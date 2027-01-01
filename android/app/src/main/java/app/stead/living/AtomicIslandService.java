package app.stead.living;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.WindowManager;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Persistent Foreground Service (`specialUse`, `stopWithTask="false"`) hosting:
 * 1. Android 16 Promoted Live Updates v2 (`stead_live_updates_v2`, IMPORTANCE_DEFAULT muted, NO setColorized(true), ProgressStyle + FLAG_PROMOTED_ONGOING + chronometer).
 * 2. Vivo T3 5G / OriginOS 6 Camera Punch-Hole Floating Overlay (`LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS`) with persistent Idle Pill mode, Dual Split Capsule, 5s Alignment Guide, and opt-in Brainrot App Nudge.
 * 3. SQLite state recovery across app close, swipe-away (`onTaskRemoved`), and device reboot.
 */
public final class AtomicIslandService extends Service {

    // Fresh channel ID for Android 16 Live Updates promotion rules (IMPORTANCE_DEFAULT, muted)
    public static final String CHANNEL_ID = "stead_live_updates_v2";
    public static final int NOTIFICATION_ID = 1601;
    public static final int TEST_NOTIFICATION_ID = 1609;

    public static final String CMD_SYNC = "app.stead.living.CMD_SYNC";
    public static final String CMD_RESTORE = "app.stead.living.CMD_RESTORE";
    public static final String CMD_OVERLAY_TOGGLE = "app.stead.living.CMD_OVERLAY_TOGGLE";
    public static final String CMD_CONFIG = "app.stead.living.CMD_CONFIG";
    public static final String CMD_ALIGN_GUIDE = "app.stead.living.CMD_ALIGN_GUIDE";
    public static final String CMD_ACTION = "app.stead.living.CMD_ACTION";
    public static final String CMD_FINISH_ALL = "app.stead.living.CMD_FINISH_ALL";
    public static final String CMD_STOP = "app.stead.living.CMD_STOP";

    public static final String EXTRA_PAYLOAD = "payload_json";
    public static final String EXTRA_CONFIG = "config_json";
    public static final String EXTRA_OVERLAY_ENABLED = "overlay_enabled";
    public static final String EXTRA_GUIDE_MS = "guide_ms";

    private static final String PREFS_NAME = "stead_native_prefs";
    private static final String KEY_OVERLAY_ENABLED = "overlay_enabled";
    private static final long BRAINROT_COOLDOWN_MS = 60_000L;

    private static volatile boolean sServiceRunning = false;
    private static volatile boolean sLastPromotableCharacteristics = false;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private IslandState currentState = IslandState.empty();
    private IslandState.IslandConfig config = IslandState.IslandConfig.defaults();
    private boolean overlayEnabled = false;
    private boolean foregroundStarted = false;
    private boolean alignmentGuideActive = false;

    private WindowManager windowManager;
    private IslandOverlayView overlayView;
    private WindowManager.LayoutParams overlayParams;
    private int overlayOffsetX = 0;

    private StepTracker stepTracker;
    private PowerManager powerManager;
    private final Map<String, Long> nudgeCooldowns = new HashMap<>();

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!shouldStayAlive()) return;
            if (overlayView != null) {
                overlayView.tick();
            }
            if (!currentState.isEmpty() && config.liveUpdateEnabled) {
                if (useOriginIsland()) {
                    long now = SystemClock.elapsedRealtime();
                    if (OriginIslandSender.shouldPostUpdate(currentState.getPrimary(), currentState.getSecondary(), now)) {
                        updateNotification();
                    }
                } else {
                    updateNotification();
                }
            }
            handler.postDelayed(this, 1000L);
        }
    };

    private boolean useOriginIsland() {
        String mode = config.resolvedMode(PermissionsHelper.isVivo());
        return "origin".equals(mode) || "both".equals(mode);
    }

    private boolean useOverlayWindow() {
        String mode = config.resolvedMode(PermissionsHelper.isVivo());
        return "overlay".equals(mode) || "both".equals(mode);
    }

    private final Runnable nudgePollRunnable = new Runnable() {
        @Override
        public void run() {
            if (!shouldPollBrainrot()) return;
            try {
                if (powerManager == null || powerManager.isInteractive()) {
                    UsageStatsHelper.ForegroundApp fg = UsageStatsHelper.detectForegroundApp(AtomicIslandService.this);
                    if (fg != null && fg.isBrainrot) {
                        long now = System.currentTimeMillis();
                        Long last = nudgeCooldowns.get(fg.packageName);
                        if (last == null || (now - last) > BRAINROT_COOLDOWN_MS) {
                            nudgeCooldowns.put(fg.packageName, now);
                            if (overlayView != null) {
                                overlayView.setBrainrotNudge(fg.label);
                            }
                            MainActivity.dispatchBrainrotNudge(fg.packageName, fg.label);
                        }
                    }
                }
            } catch (Throwable ignored) {
            }
            handler.postDelayed(this, 4000L);
        }
    };

    private final Runnable clearGuideRunnable = () -> {
        alignmentGuideActive = false;
        if (overlayView != null) {
            overlayView.setAlignmentGuide(false);
            updateOverlayLayout();
        }
        if (!shouldStayAlive()) {
            stopSelfSafely();
        }
    };

    public static boolean isServiceRunning() {
        return sServiceRunning;
    }

    public static boolean isLastPromotableCharacteristics() {
        return sLastPromotableCharacteristics;
    }

    public static boolean isSessionActive(Context context) {
        String raw = SteadDatabase.getInstance(context).get(SteadDatabase.KEY_ISLAND_STATE, "");
        return !IslandState.fromJson(raw).isEmpty();
    }

    public static boolean isOverlayPrefEnabled(Context context) {
        SharedPreferences prefs = context.getApplicationContext().getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        return prefs.getBoolean(KEY_OVERLAY_ENABLED, false);
    }

    public static void setOverlayPrefEnabled(Context context, boolean enabled) {
        SharedPreferences prefs = context.getApplicationContext().getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit().putBoolean(KEY_OVERLAY_ENABLED, enabled).apply();
    }

    public static boolean canPostPromoted(Context context) {
        return PermissionsHelper.isPromotedNotificationsGranted(context);
    }

    /**
     * Posts a real test Android 16 Live Update notification immediately and returns
     * verified framework promotion flags for the Permission Health Center UI.
     */
    public static String postTestLiveUpdate(Context context) {
        JSONObject res = new JSONObject();
        try {
            ensureChannelStatic(context);
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) {
                res.put("ok", false);
                res.put("promoted", false);
                res.put("hasPromotableCharacteristics", false);
                res.put("message", "NotificationManager unavailable.");
                return res.toString();
            }

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                    context, 1609, openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Notification.Builder builder = new Notification.Builder(context, CHANNEL_ID)
                    .setSmallIcon(R.drawable.ic_stat_stead)
                    .setContentTitle("Stead Live Update Test")
                    .setContentText("Status-bar capsule check · 18:00 cutoff")
                    .setContentIntent(pi)
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setAutoCancel(true)
                    .setTimeoutAfter(15_000L)
                    .setColor(IslandState.COLOR_MIND)
                    .setCategory(Notification.CATEGORY_PROGRESS)
                    .setVisibility(Notification.VISIBILITY_PUBLIC);

            if (Build.VERSION.SDK_INT >= 36) {
                Api36LiveUpdateHelper.applyTestProgressStyle(context, builder);
            } else {
                builder.setProgress(1000, 620, false);
            }

            Notification n = builder.build();
            boolean hasPromoChars = Build.VERSION.SDK_INT >= 36 && Api36LiveUpdateHelper.hasPromotable(n);
            sLastPromotableCharacteristics = hasPromoChars;
            boolean promoted = PermissionsHelper.isPromotedNotificationsGranted(context);

            nm.notify(TEST_NOTIFICATION_ID, n);
            res.put("ok", true);
            res.put("promoted", promoted);
            res.put("hasPromotableCharacteristics", hasPromoChars);
            res.put("message", promoted && hasPromoChars
                    ? "Promoted Live Update posted to status bar (auto-clears in 15s)."
                    : hasPromoChars
                        ? "Live Update posted — enable 'Live Updates' permission for status-bar chip."
                        : "Ongoing progress notification posted (auto-clears in 15s).");
        } catch (SecurityException se) {
            try {
                res.put("ok", false);
                res.put("promoted", false);
                res.put("hasPromotableCharacteristics", false);
                res.put("message", "Grant Notifications permission first.");
            } catch (Throwable ignored) {
            }
        } catch (Throwable t) {
            try {
                res.put("ok", false);
                res.put("promoted", false);
                res.put("hasPromotableCharacteristics", false);
                res.put("message", "Could not post test Live Update.");
            } catch (Throwable ignored) {
            }
        }
        return res.toString();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        sServiceRunning = true;
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        powerManager = (PowerManager) getSystemService(POWER_SERVICE);
        overlayEnabled = isOverlayPrefEnabled(this);
        config = IslandState.IslandConfig.fromJson(
                SteadDatabase.getInstance(this).get(SteadDatabase.KEY_ISLAND_CONFIG, "")
        );
        ensureChannelStatic(this);
        stepTracker = new StepTracker(this, (totalSteps, estimatedKm) -> {
            applyStepUpdate(totalSteps, estimatedKm);
            MainActivity.dispatchStepsToWeb(totalSteps, estimatedKm);
        });
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SteadDatabase db = SteadDatabase.getInstance(this);
        overlayEnabled = isOverlayPrefEnabled(this) && PermissionsHelper.isOverlayGranted(this);

        if (intent == null || CMD_RESTORE.equals(intent.getAction())) {
            config = IslandState.IslandConfig.fromJson(db.get(SteadDatabase.KEY_ISLAND_CONFIG, ""));
            currentState = IslandState.fromJson(db.get(SteadDatabase.KEY_ISLAND_STATE, ""));
            reconcileRuntime();
            return shouldStayAlive() ? START_REDELIVER_INTENT : START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (CMD_STOP.equals(action)) {
            currentState = IslandState.empty();
            db.remove(SteadDatabase.KEY_ISLAND_STATE);
            reconcileRuntime();
            return shouldStayAlive() ? START_REDELIVER_INTENT : START_NOT_STICKY;
        }

        if (CMD_FINISH_ALL.equals(action)) {
            currentState = IslandState.empty();
            db.remove(SteadDatabase.KEY_ISLAND_STATE);
            stepTracker.reset();
            reconcileRuntime();
            return shouldStayAlive() ? START_REDELIVER_INTENT : START_NOT_STICKY;
        }

        if (CMD_OVERLAY_TOGGLE.equals(action)) {
            boolean requested = intent.getBooleanExtra(EXTRA_OVERLAY_ENABLED, false);
            setOverlayPrefEnabled(this, requested);
            overlayEnabled = requested && PermissionsHelper.isOverlayGranted(this);
            reconcileRuntime();
            return shouldStayAlive() ? START_REDELIVER_INTENT : START_NOT_STICKY;
        }

        if (CMD_CONFIG.equals(action)) {
            boolean wasOrigin = useOriginIsland();
            String cfgJson = intent.getStringExtra(EXTRA_CONFIG);
            if (cfgJson != null && !cfgJson.isEmpty()) {
                config = IslandState.IslandConfig.fromJson(cfgJson);
                db.put(SteadDatabase.KEY_ISLAND_CONFIG, config.toJson());
            }
            boolean nowOrigin = useOriginIsland();
            if (wasOrigin && !nowOrigin) {
                OriginIslandSender.unmountAndCancel(this, NOTIFICATION_ID);
                foregroundStarted = false;
            } else if (!wasOrigin && nowOrigin) {
                OriginIslandSender.resetThrottle();
                foregroundStarted = false;
            } else if (nowOrigin) {
                OriginIslandSender.resetThrottle();
            }
            if (overlayView != null) {
                overlayView.setConfig(config);
                updateOverlayLayout();
            }
            reconcileRuntime();
            return shouldStayAlive() ? START_REDELIVER_INTENT : START_NOT_STICKY;
        }

        if (CMD_ALIGN_GUIDE.equals(action)) {
            int ms = Math.max(1500, Math.min(15000, intent.getIntExtra(EXTRA_GUIDE_MS, 5000)));
            alignmentGuideActive = true;
            handler.removeCallbacks(clearGuideRunnable);
            promoteForeground();
            syncOverlayVisibility();
            if (overlayView != null) {
                overlayView.setAlignmentGuide(true);
                updateOverlayLayout();
            }
            handler.postDelayed(clearGuideRunnable, ms);
            return START_NOT_STICKY;
        }

        if (CMD_ACTION.equals(action)) {
            String type = intent.getStringExtra(IslandActionReceiver.EXTRA_TYPE);
            String control = intent.getStringExtra(IslandActionReceiver.EXTRA_ACTION);
            handleControlAction(type, control);
            return shouldStayAlive() ? START_REDELIVER_INTENT : START_NOT_STICKY;
        }

        if (CMD_SYNC.equals(action)) {
            String json = intent.getStringExtra(EXTRA_PAYLOAD);
            currentState = IslandState.fromJson(json);
            if (currentState.isEmpty()) {
                db.remove(SteadDatabase.KEY_ISLAND_STATE);
            } else {
                db.put(SteadDatabase.KEY_ISLAND_STATE, currentState.toJson());
            }
            reconcileRuntime();
            return shouldStayAlive() ? START_REDELIVER_INTENT : START_NOT_STICKY;
        }

        return shouldStayAlive() ? START_REDELIVER_INTENT : START_NOT_STICKY;
    }

    private boolean shouldStayAlive() {
        return !currentState.isEmpty()
                || alignmentGuideActive
                || (useOverlayWindow() && config.idlePillEnabled && overlayEnabled && PermissionsHelper.isOverlayGranted(this));
    }

    private boolean shouldPollBrainrot() {
        return config.brainrotNudge
                && currentState.hasDetoxProtectionActive()
                && PermissionsHelper.isUsageStatsGranted(this);
    }

    private void reconcileRuntime() {
        IslandState.ActivityItem runItem = currentState.getRunActivity();
        if (runItem == null) {
            stepTracker.reset();
        } else {
            stepTracker.seedSteps(runItem.steps);
            if (!runItem.paused) stepTracker.start(); else stepTracker.pause();
        }

        if (!shouldStayAlive()) {
            stopSelfSafely();
            return;
        }

        promoteForeground();
        syncOverlayVisibility();
        handler.removeCallbacks(tickRunnable);
        handler.postDelayed(tickRunnable, 1000L);
        handler.removeCallbacks(nudgePollRunnable);
        if (shouldPollBrainrot()) {
            handler.postDelayed(nudgePollRunnable, 2000L);
        }
        SteadWidgetProvider.refreshAll(this);
    }

    private void handleControlAction(String type, String control) {
        if (type == null || control == null) return;

        if ("open".equals(control)) {
            launchMainActivity(type, "open", null);
            return;
        }

        long now = SystemClock.elapsedRealtime();
        List<IslandState.ActivityItem> updated = new ArrayList<>();
        for (IslandState.ActivityItem item : currentState.activities) {
            if (item.type.equals(type)) {
                if ("pause".equals(control)) {
                    updated.add(item.withPaused(true, now));
                } else if ("resume".equals(control)) {
                    updated.add(item.withPaused(false, now));
                } else if ("toggle".equals(control)) {
                    updated.add(item.withPaused(!item.paused, now));
                } else if ("plus5m".equals(control)) {
                    updated.add(item.targetSec > 0 ? item.withAddedSeconds(300, now) : item);
                } else if ("lap".equals(control)) {
                    updated.add(item.withLap(now));
                } else if ("finish".equals(control) || "stop".equals(control)) {
                    // Remove finished activity
                } else {
                    updated.add(item);
                }
            } else {
                updated.add(item);
            }
        }

        String nextPrimary = currentState.primary;
        if (updated.isEmpty()) {
            currentState = IslandState.empty();
            SteadDatabase.getInstance(this).remove(SteadDatabase.KEY_ISLAND_STATE);
        } else {
            boolean primaryExists = false;
            for (IslandState.ActivityItem item : updated) {
                if (item.type.equals(nextPrimary)) {
                    primaryExists = true;
                    break;
                }
            }
            if (!primaryExists) nextPrimary = updated.get(0).type;
            currentState = new IslandState(nextPrimary, currentState.theme, currentState.overlayEnabled, currentState.ambient, updated);
            SteadDatabase.getInstance(this).put(SteadDatabase.KEY_ISLAND_STATE, currentState.toJson());
        }

        MainActivity.dispatchActionToWeb(type, control);
        reconcileRuntime();
    }

    private void handleQuickStartFromOverlay(String type) {
        if ("study".equals(type)) {
            currentState = IslandState.createStudyDetoxDual();
        } else {
            currentState = IslandState.createQuickSingle(type);
        }
        SteadDatabase.getInstance(this).put(SteadDatabase.KEY_ISLAND_STATE, currentState.toJson());
        String changeJson = "{\"action\":\"start\",\"type\":\"" + type + "\",\"targetSec\":"
                + ("run".equals(type) ? 0 : ("sleep".equals(type) ? 1800 : ("detox".equals(type) ? 900 : 1500)))
                + ("study".equals(type) ? ",\"phoneAway\":true" : "") + "}";
        SteadDatabase.getInstance(this).put(SteadDatabase.KEY_PENDING_ISLAND_ACTION, changeJson);
        MainActivity.dispatchIslandStateChange(changeJson);
        reconcileRuntime();
    }

    private void launchMainActivity(String type, String action, String quickStart) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        if (type != null && action != null) {
            openIntent.putExtra(IslandActionReceiver.EXTRA_TYPE, type);
            openIntent.putExtra(IslandActionReceiver.EXTRA_ACTION, action);
        }
        if (quickStart != null) {
            openIntent.putExtra(SteadWidgetProvider.EXTRA_QUICK_START_TYPE, quickStart);
        }
        try {
            startActivity(openIntent);
        } catch (Throwable ignored) {
        }
        if (type != null && action != null) {
            MainActivity.dispatchActionToWeb(type, action);
        }
    }

    private void applyStepUpdate(int steps, double km) {
        if (currentState.isEmpty()) return;
        long now = SystemClock.elapsedRealtime();
        List<IslandState.ActivityItem> updated = new ArrayList<>();
        boolean changed = false;
        for (IslandState.ActivityItem item : currentState.activities) {
            if ("run".equals(item.type) && !item.paused) {
                updated.add(item.withSteps(steps, km, now));
                changed = true;
            } else {
                updated.add(item);
            }
        }
        if (!changed) return;
        currentState = new IslandState(currentState.primary, currentState.theme, currentState.overlayEnabled, currentState.ambient, updated);
        SteadDatabase.getInstance(this).put(SteadDatabase.KEY_ISLAND_STATE, currentState.toJson());
        if (overlayView != null) overlayView.setState(currentState);
        if (config.liveUpdateEnabled) {
            if (useOriginIsland()) {
                if (OriginIslandSender.shouldPostUpdate(currentState.getPrimary(), currentState.getSecondary(), now)) {
                    updateNotification();
                }
            } else {
                updateNotification();
            }
        }
    }

    private void cyclePrimary() {
        if (currentState.activities.size() < 2) return;
        IslandState.ActivityItem sec = currentState.getSecondary();
        if (sec == null) return;
        currentState = new IslandState(sec.type, currentState.theme, currentState.overlayEnabled, currentState.ambient, currentState.activities);
        SteadDatabase.getInstance(this).put(SteadDatabase.KEY_ISLAND_STATE, currentState.toJson());
        if (overlayView != null) overlayView.setState(currentState);
        if (config.liveUpdateEnabled) {
            if (useOriginIsland()) OriginIslandSender.resetThrottle();
            updateNotification();
        }
    }

    public static void ensureChannelStatic(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.channel_island_name),
                NotificationManager.IMPORTANCE_DEFAULT
        );
        ch.setDescription(context.getString(R.string.channel_island_desc));
        ch.setShowBadge(false);
        ch.setSound(null, null);
        ch.enableVibration(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
        OriginIslandSender.ensureChannel(context);
    }

    private void promoteForeground() {
        Notification notification = buildNotification();
        if (!foregroundStarted) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
                } else {
                    startForeground(NOTIFICATION_ID, notification);
                }
                foregroundStarted = true;
            } catch (Throwable ignored) {
                updateNotification();
            }
        } else {
            updateNotification();
        }
    }

    private void updateNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        try {
            nm.notify(NOTIFICATION_ID, buildNotification());
        } catch (SecurityException ignored) {
        }
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPi = PendingIntent.getActivity(
                this, 10, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        // Idle home-screen capsule foreground notification (calm, silent, low profile)
        if (currentState.isEmpty()) {
            Notification.Builder idleBuilder = new Notification.Builder(this, CHANNEL_ID)
                    .setSmallIcon(R.drawable.ic_stat_stead)
                    .setContentTitle("Stead Atomic Island active")
                    .setContentText("Tap your punch-hole pill to start Study, Run, Detox, or Sleep.")
                    .setContentIntent(contentPi)
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setColor(IslandState.COLOR_MIND)
                    .setCategory(Notification.CATEGORY_SERVICE)
                    .setVisibility(Notification.VISIBILITY_PUBLIC);
            return idleBuilder.build();
        }

        IslandState.ActivityItem primary = currentState.getPrimary();
        IslandState.ActivityItem secondary = currentState.getSecondary();
        long now = SystemClock.elapsedRealtime();

        int iconRes = statusIconFor(primary.type);
        int progress = primary.progressPermille(now);
        String chip = primary.shortChipText(now);
        String title = primary.label + (primary.paused ? " · Paused" : "");
        String text = primary.richSubtitle(now);
        if (secondary != null) {
            text = text + "  |  " + secondary.label + " " + secondary.shortChipText(now);
        }

        boolean originMode = useOriginIsland();
        String activeChannel = originMode ? OriginIslandSender.CHANNEL_ID : CHANNEL_ID;

        // CRITICAL: NO setColorized(true), IMPORTANCE_DEFAULT muted channel
        Notification.Builder builder = new Notification.Builder(this, activeChannel)
                .setSmallIcon(iconRes)
                .setContentTitle(title)
                .setContentText(text)
                .setContentIntent(contentPi)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setColor(primary.colorArgb)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setVisibility(Notification.VISIBILITY_PUBLIC);

        if (!primary.paused) {
            if (primary.targetSec > 0) {
                long remainingMs = Math.max(0L, (primary.targetSec - primary.liveElapsedSec(now)) * 1000L);
                builder.setShowWhen(true)
                        .setUsesChronometer(true)
                        .setChronometerCountDown(true)
                        .setWhen(System.currentTimeMillis() + remainingMs);
            } else {
                long elapsedMs = primary.liveElapsedSec(now) * 1000L;
                builder.setShowWhen(true)
                        .setUsesChronometer(true)
                        .setChronometerCountDown(false)
                        .setWhen(System.currentTimeMillis() - elapsedMs);
            }
        }

        if (primary.paused) {
            builder.addAction(makeAction(primary.type, "resume", R.drawable.ic_act_play, "Resume", 101));
        } else {
            builder.addAction(makeAction(primary.type, "pause", R.drawable.ic_act_pause, "Pause", 102));
        }
        if ("run".equals(primary.type)) {
            builder.addAction(makeAction(primary.type, "lap", R.drawable.ic_act_lap, "Lap", 103));
        } else if (primary.targetSec > 0) {
            builder.addAction(makeAction(primary.type, "plus5m", R.drawable.ic_act_plus, "+5m", 104));
        }
        builder.addAction(makeAction(primary.type, "finish", R.drawable.ic_act_stop, "Finish", 105));

        if (originMode) {
            // Native Vivo OriginOS 6 Origin Island SuperX payload (shared icon, scene TRAIN)
            OriginIslandSender.attachSuperXExtras(
                    this, builder, primary, secondary, iconRes, config.originIslandTemplate, now
            );
        } else if (Build.VERSION.SDK_INT >= 36 && config.liveUpdateEnabled) {
            Api36LiveUpdateHelper.applyProgressStyle(this, builder, primary, secondary, progress, chip, iconRes, now);
        } else {
            builder.setProgress(1000, progress, false);
        }

        Notification n = builder.build();
        if (Build.VERSION.SDK_INT >= 36) {
            sLastPromotableCharacteristics = Api36LiveUpdateHelper.hasPromotable(n);
        }
        return n;
    }

    private Notification.Action makeAction(String type, String control, int iconRes, String label, int reqCode) {
        Intent intent = new Intent(this, IslandActionReceiver.class);
        intent.setAction(IslandActionReceiver.ACTION_ISLAND_CONTROL);
        intent.putExtra(IslandActionReceiver.EXTRA_TYPE, type);
        intent.putExtra(IslandActionReceiver.EXTRA_ACTION, control);
        PendingIntent pi = PendingIntent.getBroadcast(
                this, reqCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        return new Notification.Action.Builder(Icon.createWithResource(this, iconRes), label, pi).build();
    }

    private int statusIconFor(String type) {
        switch (type) {
            case "run": return R.drawable.ic_stat_move;
            case "sleep": return R.drawable.ic_stat_sleep;
            case "detox": return R.drawable.ic_stat_detox;
            default: return R.drawable.ic_stat_mind;
        }
    }

    private void syncOverlayVisibility() {
        boolean shouldShow = alignmentGuideActive
                || (useOverlayWindow()
                && overlayEnabled
                && PermissionsHelper.isOverlayGranted(this)
                && (!currentState.isEmpty() || config.idlePillEnabled));

        if (!shouldShow || windowManager == null) {
            removeOverlay();
            return;
        }

        if (overlayView == null) {
            overlayView = new IslandOverlayView(this, new IslandOverlayView.Callback() {
                @Override
                public void onControlAction(String type, String action) {
                    handleControlAction(type, action);
                }

                @Override
                public void onQuickStart(String type) {
                    handleQuickStartFromOverlay(type);
                }

                @Override
                public void onCyclePrimary() {
                    cyclePrimary();
                }

                @Override
                public void onHorizontalDrag(float deltaRawX) {
                    if (overlayParams == null || overlayView == null || windowManager == null) return;
                    int maxOffset = Math.max(0, (getResources().getDisplayMetrics().widthPixels - overlayView.desiredWidthPx()) / 2);
                    overlayOffsetX = Math.max(-maxOffset, Math.min(maxOffset, Math.round(overlayOffsetX + deltaRawX)));
                    overlayParams.x = overlayOffsetX;
                    try {
                        windowManager.updateViewLayout(overlayView, overlayParams);
                    } catch (Throwable ignored) {
                    }
                }

                @Override
                public void onExpandChanged(boolean expanded) {
                    updateOverlayLayout();
                }

                @Override
                public void onBackToStead() {
                    launchMainActivity("detox", "open", null);
                }

                @Override
                public void onDismissNudge() {
                    updateOverlayLayout();
                }
            });
            overlayView.setConfig(config);
            overlayView.setState(currentState);
            overlayView.setAlignmentGuide(alignmentGuideActive);

            overlayParams = new WindowManager.LayoutParams(
                    overlayView.desiredWidthPx(),
                    overlayView.desiredHeightPx(),
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                            | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                    PixelFormat.TRANSLUCENT
            );
            overlayParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Api30CutoutModeHelper.applyAlways(overlayParams);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                Api28CutoutModeHelper.applyShortEdges(overlayParams);
            }
            overlayParams.x = overlayOffsetX;
            overlayParams.y = computeOverlayTopY();
            try {
                windowManager.addView(overlayView, overlayParams);
            } catch (Throwable ignored) {
                overlayView = null;
            }
        } else {
            overlayView.setConfig(config);
            overlayView.setState(currentState);
            updateOverlayLayout();
        }
    }

    private void updateOverlayLayout() {
        if (overlayView == null || overlayParams == null || windowManager == null) return;
        overlayParams.width = overlayView.desiredWidthPx();
        overlayParams.height = overlayView.desiredHeightPx();
        overlayParams.x = overlayView.isExpanded() ? 0 : overlayOffsetX;
        overlayParams.y = computeOverlayTopY();
        try {
            windowManager.updateViewLayout(overlayView, overlayParams);
        } catch (Throwable ignored) {
        }
    }

    /**
     * Aligns compact pill vertically onto the real camera punch-hole center (`DisplayCutout`)
     * with user `yOffsetDp` fine-tuning; expanded card drops cleanly beneath the lens.
     */
    private int computeOverlayTopY() {
        float density = getResources().getDisplayMetrics().density;
        IslandState.CutoutMetrics cm = IslandState.CutoutMetrics.fromJson(
                SteadDatabase.getInstance(this).get(SteadDatabase.KEY_CUTOUT_METRICS, "")
        );
        int userY = Math.round(config.yOffsetDp * density);
        if (overlayView != null && overlayView.isExpanded()) {
            int baseBottom = cm.hasCutout && cm.bottomPx > 0
                    ? cm.bottomPx
                    : getStatusBarHeightPx();
            return Math.max(0, baseBottom + Math.round(6f * density) + userY);
        }

        int pillVisualCenterOffset = alignmentGuideActive ? Math.round(26f * density) : Math.round(24f * density);
        int lensCenterY;
        if (cm.hasCutout && cm.heightPx > 0) {
            lensCenterY = cm.topPx + (cm.heightPx / 2);
        } else {
            lensCenterY = getStatusBarHeightPx() / 2;
        }
        return Math.max(0, lensCenterY - pillVisualCenterOffset + userY);
    }

    private int getStatusBarHeightPx() {
        float density = getResources().getDisplayMetrics().density;
        int resId = getResources().getIdentifier("status_bar_height", "dimen", "android");
        return resId > 0 ? getResources().getDimensionPixelSize(resId) : Math.round(32f * density);
    }

    private void removeOverlay() {
        if (overlayView != null && windowManager != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Throwable ignored) {
            }
        }
        overlayView = null;
        overlayParams = null;
    }

    private void stopSelfSafely() {
        handler.removeCallbacks(tickRunnable);
        handler.removeCallbacks(nudgePollRunnable);
        handler.removeCallbacks(clearGuideRunnable);
        stepTracker.stop();
        removeOverlay();
        OriginIslandSender.unmountAndCancel(this, NOTIFICATION_ID);
        if (foregroundStarted) {
            try {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } catch (Throwable ignored) {
            }
            foregroundStarted = false;
        }
        stopSelf();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Keep the Atomic Island alive when user swipes Stead away from Recents!
        if (shouldStayAlive()) {
            try {
                Intent restart = new Intent(getApplicationContext(), AtomicIslandService.class);
                restart.setAction(CMD_RESTORE);
                PendingIntent pi = PendingIntent.getForegroundService(
                        getApplicationContext(), 1699, restart,
                        PendingIntent.FLAG_ONE_SHOT | PendingIntent.FLAG_IMMUTABLE
                );
                AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
                if (am != null) {
                    am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + 1200L, pi);
                }
            } catch (Throwable ignored) {
            }
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        sServiceRunning = false;
        handler.removeCallbacks(tickRunnable);
        handler.removeCallbacks(nudgePollRunnable);
        handler.removeCallbacks(clearGuideRunnable);
        stepTracker.stop();
        removeOverlay();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    // --- Strictly isolated API-level helpers ---

    private static final class Api28CutoutModeHelper {
        static void applyShortEdges(WindowManager.LayoutParams lp) {
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
    }

    private static final class Api30CutoutModeHelper {
        static void applyAlways(WindowManager.LayoutParams lp) {
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            // CRITICAL: Prevent Android 11-16 & OriginOS 6 from pushing TYPE_APPLICATION_OVERLAY
            // below the status bar / native Origin Island!
            lp.setFitInsetsTypes(0);
            lp.setFitInsetsSides(0);
            lp.setFitInsetsIgnoringVisibility(true);
        }
    }

    private static final class Api36LiveUpdateHelper {

        static boolean hasPromotable(Notification n) {
            return n.hasPromotableCharacteristics();
        }

        static void applyTestProgressStyle(Context context, Notification.Builder builder) {
            Notification.ProgressStyle style = new Notification.ProgressStyle()
                    .setStyledByProgress(false)
                    .setProgress(620)
                    .addProgressSegment(new Notification.ProgressStyle.Segment(620).setColor(IslandState.COLOR_MIND))
                    .addProgressSegment(new Notification.ProgressStyle.Segment(380).setColor(Color.argb(64, 166, 177, 173)))
                    .setProgressStartIcon(Icon.createWithResource(context, R.drawable.ic_stat_stead));
            builder.setStyle(style);
            builder.setShortCriticalText("LIVE");
            builder.setFlag(Notification.FLAG_PROMOTED_ONGOING, true);
        }

        static void applyProgressStyle(
                Context context,
                Notification.Builder builder,
                IslandState.ActivityItem primary,
                IslandState.ActivityItem secondary,
                int progressPermille,
                String shortChipText,
                int iconRes,
                long nowMs
        ) {
            int clamped = Math.max(0, Math.min(1000, progressPermille));
            int elapsedSeg = Math.max(1, clamped);
            int remainingSeg = Math.max(1, 1000 - clamped);
            int trackColor = Color.argb(64, 166, 177, 173);

            Notification.ProgressStyle style = new Notification.ProgressStyle()
                    .setStyledByProgress(false)
                    .setProgress(clamped)
                    .addProgressSegment(new Notification.ProgressStyle.Segment(elapsedSeg).setColor(primary.colorArgb))
                    .addProgressSegment(new Notification.ProgressStyle.Segment(remainingSeg).setColor(trackColor))
                    .setProgressStartIcon(Icon.createWithResource(context, iconRes));

            if ("run".equals(primary.type) && primary.laps > 0) {
                int markerCount = Math.min(4, primary.laps);
                for (int i = 1; i <= markerCount; i++) {
                    int pos = Math.min(980, i * (1000 / (markerCount + 1)));
                    style.addProgressPoint(new Notification.ProgressStyle.Point(pos).setColor(0xFFF6F4EF));
                }
            } else if (secondary != null) {
                int secPos = Math.max(40, Math.min(960, secondary.progressPermille(nowMs)));
                style.addProgressPoint(new Notification.ProgressStyle.Point(secPos).setColor(secondary.colorArgb));
            }

            builder.setStyle(style);
            if (shortChipText != null && !shortChipText.isEmpty()) {
                builder.setShortCriticalText(shortChipText.length() > 7 ? shortChipText.substring(0, 7) : shortChipText);
            }
            builder.setFlag(Notification.FLAG_PROMOTED_ONGOING, true);
        }
    }
}
