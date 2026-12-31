package app.stead.living;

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
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.WindowManager;

import java.util.ArrayList;
import java.util.List;

/**
 * Foreground Service (`specialUse`) hosting:
 * 1. Android 16 Promoted Ongoing Live Update Notification (`Notification.ProgressStyle` + `FLAG_PROMOTED_ONGOING` + `setShortCriticalText`), isolated safely for API 36+.
 * 2. Interactive OriginOS 6 Floating Atomic Island Overlay via `WindowManager` (`TYPE_APPLICATION_OVERLAY`).
 * 3. Monotonic 1s internal ticker & hardware StepTracker during active runs.
 */
public final class AtomicIslandService extends Service {

    public static final String CHANNEL_ID = "stead_atomic_island_live";
    public static final int NOTIFICATION_ID = 1601;

    public static final String CMD_SYNC = "app.stead.living.CMD_SYNC";
    public static final String CMD_OVERLAY_TOGGLE = "app.stead.living.CMD_OVERLAY_TOGGLE";
    public static final String CMD_ACTION = "app.stead.living.CMD_ACTION";
    public static final String CMD_STOP = "app.stead.living.CMD_STOP";

    public static final String EXTRA_PAYLOAD = "payload_json";
    public static final String EXTRA_OVERLAY_ENABLED = "overlay_enabled";

    private static final String PREFS_NAME = "stead_native_prefs";
    private static final String KEY_OVERLAY_ENABLED = "overlay_enabled";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private IslandState currentState = IslandState.empty();
    private boolean overlayEnabled = false;
    private boolean foregroundStarted = false;

    private WindowManager windowManager;
    private IslandOverlayView overlayView;
    private WindowManager.LayoutParams overlayParams;
    private int overlayOffsetX = 0;

    private StepTracker stepTracker;

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            if (currentState.isEmpty()) {
                return;
            }
            if (overlayView != null) {
                overlayView.tick();
            }
            updateNotification();
            handler.postDelayed(this, 1000L);
        }
    };

    public static boolean isOverlayPrefEnabled(Context context) {
        SharedPreferences prefs = context.getApplicationContext().getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        return prefs.getBoolean(KEY_OVERLAY_ENABLED, false);
    }

    public static void setOverlayPrefEnabled(Context context, boolean enabled) {
        SharedPreferences prefs = context.getApplicationContext().getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit().putBoolean(KEY_OVERLAY_ENABLED, enabled).apply();
    }

    public static boolean canPostPromoted(Context context) {
        if (Build.VERSION.SDK_INT < 36) return false;
        try {
            NotificationManager nm = context.getSystemService(NotificationManager.class);
            return nm != null && Api36LiveUpdateHelper.canPostPromoted(nm);
        } catch (Throwable ignored) {
            return false;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        overlayEnabled = isOverlayPrefEnabled(this);
        ensureChannel();
        stepTracker = new StepTracker(this, (deltaSteps, estimatedKm) -> {
            applyStepUpdate(deltaSteps, estimatedKm);
            MainActivity.dispatchStepsToWeb(deltaSteps, estimatedKm);
        });
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelfSafely();
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (CMD_STOP.equals(action)) {
            stopSelfSafely();
            return START_NOT_STICKY;
        }

        if (CMD_OVERLAY_TOGGLE.equals(action)) {
            overlayEnabled = intent.getBooleanExtra(EXTRA_OVERLAY_ENABLED, false);
            setOverlayPrefEnabled(this, overlayEnabled);
            if (!currentState.isEmpty()) {
                syncOverlayVisibility();
            } else {
                removeOverlay();
                stopSelfSafely();
            }
            return START_NOT_STICKY;
        }

        if (CMD_ACTION.equals(action)) {
            String type = intent.getStringExtra(IslandActionReceiver.EXTRA_TYPE);
            String control = intent.getStringExtra(IslandActionReceiver.EXTRA_ACTION);
            handleControlAction(type, control);
            return START_NOT_STICKY;
        }

        if (CMD_SYNC.equals(action)) {
            String json = intent.getStringExtra(EXTRA_PAYLOAD);
            IslandState next = IslandState.fromJson(json);
            overlayEnabled = isOverlayPrefEnabled(this) && Settings.canDrawOverlays(this);

            currentState = next;
            if (currentState.isEmpty()) {
                stepTracker.reset();
                handler.removeCallbacks(tickRunnable);
                removeOverlay();
                stopSelfSafely();
                return START_NOT_STICKY;
            }

            IslandState.ActivityItem runItem = currentState.getRunActivity();
            if (runItem == null) {
                stepTracker.reset();
            } else {
                stepTracker.seedSteps(runItem.steps);
                if (!runItem.paused) {
                    stepTracker.start();
                } else {
                    stepTracker.pause();
                }
            }

            promoteForeground();
            syncOverlayVisibility();
            handler.removeCallbacks(tickRunnable);
            handler.postDelayed(tickRunnable, 1000L);
            return START_STICKY;
        }

        return START_NOT_STICKY;
    }

    private void handleControlAction(String type, String control) {
        if (type == null || control == null) return;

        if ("open".equals(control)) {
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            openIntent.putExtra(IslandActionReceiver.EXTRA_TYPE, type);
            openIntent.putExtra(IslandActionReceiver.EXTRA_ACTION, "open");
            try {
                startActivity(openIntent);
            } catch (Exception ignored) {
            }
            MainActivity.dispatchActionToWeb(type, "open");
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
                    // Omit finished item immediately in native view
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
        }

        // Notify WebView JS so web store & island stay 100% in sync!
        MainActivity.dispatchActionToWeb(type, control);

        if (currentState.isEmpty()) {
            stepTracker.reset();
            handler.removeCallbacks(tickRunnable);
            removeOverlay();
            stopSelfSafely();
        } else {
            IslandState.ActivityItem runItem = currentState.getRunActivity();
            if (runItem == null) {
                stepTracker.reset();
            } else if (!runItem.paused) {
                stepTracker.start();
            } else {
                stepTracker.pause();
            }
            if (overlayView != null) overlayView.setState(currentState);
            updateNotification();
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
        if (overlayView != null) overlayView.setState(currentState);
        updateNotification();
    }

    private void cyclePrimary() {
        if (currentState.activities.size() < 2) return;
        IslandState.ActivityItem sec = currentState.getSecondary();
        if (sec == null) return;
        currentState = new IslandState(sec.type, currentState.theme, currentState.overlayEnabled, currentState.ambient, currentState.activities);
        if (overlayView != null) overlayView.setState(currentState);
        updateNotification();
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                getString(R.string.channel_island_name),
                NotificationManager.IMPORTANCE_LOW
        );
        ch.setDescription(getString(R.string.channel_island_desc));
        ch.setShowBadge(false);
        ch.setSound(null, null);
        ch.enableVibration(false);
        nm.createNotificationChannel(ch);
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
            } catch (Exception ignored) {
                updateNotification();
            }
        } else {
            updateNotification();
        }
    }

    private void updateNotification() {
        if (currentState.isEmpty()) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        try {
            nm.notify(NOTIFICATION_ID, buildNotification());
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS not yet granted
        }
    }

    private Notification buildNotification() {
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

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPi = PendingIntent.getActivity(
                this,
                10,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder builder = new Notification.Builder(this, CHANNEL_ID)
                .setSmallIcon(iconRes)
                .setContentTitle(title)
                .setContentText(text)
                .setContentIntent(contentPi)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setColor(primary.colorArgb)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setVisibility(Notification.VISIBILITY_PUBLIC);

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

        if (Build.VERSION.SDK_INT >= 36) {
            Api36LiveUpdateHelper.applyProgressStyle(this, builder, primary, secondary, progress, chip, iconRes, now);
        } else {
            builder.setProgress(1000, progress, false);
        }

        return builder.build();
    }

    private Notification.Action makeAction(String type, String control, int iconRes, String label, int reqCode) {
        Intent intent = new Intent(this, IslandActionReceiver.class);
        intent.setAction(IslandActionReceiver.ACTION_ISLAND_CONTROL);
        intent.putExtra(IslandActionReceiver.EXTRA_TYPE, type);
        intent.putExtra(IslandActionReceiver.EXTRA_ACTION, control);
        PendingIntent pi = PendingIntent.getBroadcast(
                this,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        return new Notification.Action.Builder(
                Icon.createWithResource(this, iconRes),
                label,
                pi
        ).build();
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
        if (!overlayEnabled || !Settings.canDrawOverlays(this) || currentState.isEmpty()) {
            removeOverlay();
            return;
        }
        if (windowManager == null) return;

        if (overlayView == null) {
            overlayView = new IslandOverlayView(this, new IslandOverlayView.Callback() {
                @Override
                public void onControlAction(String type, String action) {
                    handleControlAction(type, action);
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
                    } catch (Exception ignored) {
                    }
                }

                @Override
                public void onExpandChanged(boolean expanded) {
                    updateOverlayDimensions();
                }
            });
            overlayView.setState(currentState);

            int topMargin = getStatusBarTopMargin();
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
            overlayParams.x = overlayOffsetX;
            overlayParams.y = topMargin;
            try {
                windowManager.addView(overlayView, overlayParams);
            } catch (Exception ignored) {
                overlayView = null;
            }
        } else {
            overlayView.setState(currentState);
            updateOverlayDimensions();
        }
    }

    private void updateOverlayDimensions() {
        if (overlayView == null || overlayParams == null || windowManager == null) return;
        overlayParams.width = overlayView.desiredWidthPx();
        overlayParams.height = overlayView.desiredHeightPx();
        overlayParams.x = overlayView.isExpanded() ? 0 : overlayOffsetX;
        try {
            windowManager.updateViewLayout(overlayView, overlayParams);
        } catch (Exception ignored) {
        }
    }

    private int getStatusBarTopMargin() {
        float density = getResources().getDisplayMetrics().density;
        int resId = getResources().getIdentifier("status_bar_height", "dimen", "android");
        int sbPx = resId > 0 ? getResources().getDimensionPixelSize(resId) : Math.round(28f * density);
        return sbPx + Math.round(6f * density);
    }

    private void removeOverlay() {
        if (overlayView != null && windowManager != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {
            }
        }
        overlayView = null;
        overlayParams = null;
    }

    private void stopSelfSafely() {
        handler.removeCallbacks(tickRunnable);
        stepTracker.stop();
        removeOverlay();
        if (foregroundStarted) {
            try {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } catch (Exception ignored) {
            }
            foregroundStarted = false;
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(tickRunnable);
        stepTracker.stop();
        removeOverlay();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /**
     * Strictly isolated Android 16 (API 36) Live Update helper.
     * Because this class is only touched inside `if (Build.VERSION.SDK_INT >= 36)`,
     * older Android versions (API 26–35) never resolve `Notification.ProgressStyle`,
     * preventing NoClassDefFoundError / VerifyError.
     */
    private static final class Api36LiveUpdateHelper {

        static boolean canPostPromoted(NotificationManager nm) {
            return nm.canPostPromotedNotifications();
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

            // Add milestone / secondary marker points for multi-activity or run laps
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
            // Verified API 36 flag (0x40000 = 262144) requesting Android 16 Live Update promotion
            builder.setFlag(Notification.FLAG_PROMOTED_ONGOING, true);
        }
    }
}
