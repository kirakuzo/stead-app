package app.stead.living;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONObject;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * Native Vivo / iQOO OriginOS 6 Origin Island (`notification.superx.*`) integration.
 *
 * Drives the REAL built-in Origin Island around the front camera cutout without root or
 * duplicate floating overlay windows, using the SuperX notification extras wire format
 * (`operation`, `showNotify`, `template`, `scene`, `baseInfos`, `capsule`, `infos`,
 * `shortInfos`, `island`) plus `setSuperXInfosSceneList` registration and graceful
 * `operation = 2` unmount before cancel.
 *
 * On non-Vivo ROMs, unknown extras are silently ignored and the notification renders normally.
 */
public final class OriginIslandSender {

    public static final String CHANNEL_ID = "stead_origin_island_v1";
    public static final int TEST_NOTIFICATION_ID = 3009;

    private static final int OP_SHOW = 0;
    private static final int OP_END = 2;
    private static final String SCENE = "TRAIN";

    // Right-side Origin Island templates (OriginOS 6 SuperX protocol)
    public static final int TPL_RHYTHM = 1;
    public static final int TPL_PROGRESS = 2;
    public static final int TPL_LOADING = 3;
    public static final int TPL_TEXT_ICON = 4;
    public static final int TPL_ICON_TEXT = 5;
    public static final int TPL_CAPSULE = 6;

    // Vivo rate-limits SuperX updates to roughly once per 10 seconds
    private static final long MIN_UPDATE_INTERVAL_MS = 9_500L;

    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static boolean sSceneRegistered = false;
    private static long sLastPostRealtimeMs = 0L;
    private static String sLastSignature = "";
    private static int sChangeRecord = 0;
    private static Runnable sPendingTestUnmount = null;

    private OriginIslandSender() {}

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "Origin Island Sync",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            ch.setDescription("Syncs live Study, Run, Sleep, and Detox timers directly into Vivo Origin Island.");
            ch.setShowBadge(false);
            ch.setSound(null, null);
            ch.enableVibration(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        } catch (Throwable ignored) {
        }
    }

    /**
     * Best-effort read of ro.vivo.os.version. Returns "" if restricted on this ROM.
     */
    public static String getOriginOsVersion() {
        try {
            Class<?> sp = Class.forName("android.os.SystemProperties");
            Method get = sp.getMethod("get", String.class);
            Object val = get.invoke(null, "ro.vivo.os.version");
            return val instanceof String ? ((String) val).trim() : "";
        } catch (Throwable ignored) {
            return "";
        }
    }

    public static void registerScene(Context context) {
        if (sSceneRegistered) return;
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            Method m = NotificationManager.class.getMethod(
                    "setSuperXInfosSceneList",
                    List.class, List.class, List.class, List.class
            );
            ArrayList<String> scenes = new ArrayList<>(Collections.singletonList(SCENE));
            ArrayList<String> enables = new ArrayList<>(Collections.singletonList("true"));
            ArrayList<String> pkgs = new ArrayList<>(Collections.singletonList(context.getPackageName()));
            ArrayList<String> states = new ArrayList<>(Collections.singletonList("true"));
            m.invoke(nm, scenes, enables, pkgs, states);
            sSceneRegistered = true;
        } catch (Throwable ignored) {
            // Try ArrayList signature variant on some Vivo builds
            try {
                NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null) return;
                Method m = NotificationManager.class.getMethod(
                        "setSuperXInfosSceneList",
                        ArrayList.class, ArrayList.class, ArrayList.class, ArrayList.class
                );
                ArrayList<String> scenes = new ArrayList<>(Collections.singletonList(SCENE));
                ArrayList<String> enables = new ArrayList<>(Collections.singletonList("true"));
                ArrayList<String> pkgs = new ArrayList<>(Collections.singletonList(context.getPackageName()));
                ArrayList<String> states = new ArrayList<>(Collections.singletonList("true"));
                m.invoke(nm, scenes, enables, pkgs, states);
                sSceneRegistered = true;
            } catch (Throwable ignored2) {
                // Method absent on non-Vivo ROMs; extras alone still ride safely.
            }
        }
    }

    public static void resetThrottle() {
        sLastPostRealtimeMs = 0L;
        sLastSignature = "";
    }

    /**
     * Returns true when we should push a fresh SuperX notification update to Vivo's Origin Island
     * (immediately on state changes, or throttled to ~10s for steady progress ticks).
     */
    public static boolean shouldPostUpdate(IslandState.ActivityItem primary, IslandState.ActivityItem secondary, long nowMs) {
        if (primary == null) return false;
        String sig = primary.type + "|" + primary.label + "|" + primary.paused
                + "|" + primary.laps + "|" + primary.targetSec
                + "|" + (secondary != null ? secondary.type : "");
        if (!sig.equals(sLastSignature)) {
            sLastSignature = sig;
            sLastPostRealtimeMs = nowMs;
            return true;
        }
        if ((nowMs - sLastPostRealtimeMs) >= MIN_UPDATE_INTERVAL_MS) {
            sLastPostRealtimeMs = nowMs;
            return true;
        }
        return false;
    }

    public static void attachSuperXExtras(
            Context context,
            Notification.Builder builder,
            IslandState.ActivityItem primary,
            IslandState.ActivityItem secondary,
            int iconRes,
            String templatePref,
            long nowMs
    ) {
        if (builder == null || primary == null) return;
        registerScene(context);

        int pct = Math.max(0, Math.min(100, primary.progressPermille(nowMs) / 10));
        int templateId = resolveTemplateId(primary, pct, templatePref);
        boolean progressMode = (templateId == TPL_PROGRESS) && pct > 0 && pct < 100;

        String title = shortTitle(primary);
        String content = primary.shortChipText(nowMs);
        String subText = primary.richSubtitle(nowMs);
        if (secondary != null) {
            subText = subText + " · " + shortTitle(secondary) + " " + secondary.shortChipText(nowMs);
        }
        String leftText = shortLeftText(primary);
        String rightText = content;

        // Share ONE Icon instance across all SuperX bundles (required for both wings to render).
        Icon sharedIcon = null;
        try {
            sharedIcon = Icon.createWithResource(context, iconRes);
        } catch (Throwable ignored) {
        }

        sChangeRecord++;
        Bundle extras = buildSuperXBundle(
                title,
                content,
                subText,
                leftText,
                rightText,
                templateId,
                progressMode,
                pct,
                primary.colorArgb,
                sharedIcon,
                sChangeRecord
        );
        builder.addExtras(extras);
    }

    public static Bundle buildSuperXBundle(
            String title,
            String content,
            String subText,
            String leftText,
            String rightText,
            int templateId,
            boolean progressMode,
            int progressPercent,
            int accentColor,
            Icon sharedIcon,
            int changeRecord
    ) {
        Bundle root = new Bundle();
        int pct = Math.max(0, Math.min(100, progressPercent));

        root.putInt("notification.superx.operation", OP_SHOW);
        root.putBoolean("notification.superx.showNotify", true);
        root.putInt("notification.superx.template", progressMode ? 2 : 1);
        root.putString("notification.superx.scene", SCENE);
        root.putInt("notification.superx.changedRecord", changeRecord);

        // baseInfos
        Bundle baseInfos = new Bundle();
        baseInfos.putCharSequence("notification.superx.baseInfos.title", title);
        baseInfos.putCharSequence("notification.superx.baseInfos.content", content);
        if (sharedIcon != null) {
            baseInfos.putParcelable("notification.superx.baseInfos.icon", sharedIcon);
        }
        if (subText != null && !subText.isEmpty()) {
            baseInfos.putInt("notification.superx.baseInfos.subInfo", 1);
            baseInfos.putString("notification.superx.baseInfos.subText", subText);
        }
        root.putBundle("notification.superx.baseInfos", baseInfos);

        // capsule (required for OriginOS template resolution)
        Bundle capsule = new Bundle();
        capsule.putInt("notification.superx.capsule.state", 1);
        capsule.putCharSequence("notification.superx.capsule.content", leftText != null && !leftText.isEmpty() ? leftText : title);
        if (sharedIcon != null) {
            capsule.putParcelable("notification.superx.capsule.icon", sharedIcon);
        }
        root.putBundle("notification.superx.capsule", capsule);

        // infos
        Bundle infos = new Bundle();
        if (progressMode) {
            infos.putInt("notification.superx.infos.progress", pct);
            infos.putInt("notification.superx.infos.progressColor", accentColor);
            if (sharedIcon != null) {
                ArrayList<Icon> nodes = new ArrayList<>();
                nodes.add(sharedIcon);
                nodes.add(sharedIcon);
                infos.putParcelableArrayList("notification.superx.infos.nodeIcon", nodes);
                infos.putParcelable("notification.superx.infos.indicatorIcon", sharedIcon);
                infos.putInt("notification.superx.infos.indicatorLoc", 1);
            }
        } else {
            infos.putString("notification.superx.infos.describe", subText != null && !subText.isEmpty() ? subText : title);
            infos.putString("notification.superx.infos.coreInfo", content);
            if (sharedIcon != null) {
                infos.putParcelable("notification.superx.infos.image", sharedIcon);
            }
        }
        root.putBundle("notification.superx.infos", infos);

        // shortInfos (card expansion parity)
        Bundle shortInfos = new Bundle();
        shortInfos.putString("notification.superx.shortInfos.describeShort", subText != null && !subText.isEmpty() ? subText : title);
        shortInfos.putString("notification.superx.shortInfos.coreInfoShort", content);
        if (sharedIcon != null) {
            shortInfos.putParcelable("notification.superx.shortInfos.image", sharedIcon);
        }
        root.putBundle("notification.superx.shortInfos", shortInfos);

        // island (left wing template fixed to 1; right wing template 1..6)
        Bundle island = new Bundle();
        island.putInt("island.superx.leftTemplate", 1);
        island.putInt("island.superx.rightTemplate", templateId);

        Bundle left = new Bundle();
        left.putString("island.superx.leftInfo.content", leftText != null && !leftText.isEmpty() ? leftText : title);
        if (sharedIcon != null) {
            left.putParcelable("island.superx.leftInfo.icon", sharedIcon);
        }
        island.putBundle("island.superx.leftInfo", left);

        Bundle right = new Bundle();
        switch (templateId) {
            case TPL_RHYTHM: {
                right.putInt("island.superx.rightInfo.waveState", 1);
                ArrayList<Integer> waveColors = new ArrayList<>();
                waveColors.add(accentColor);
                right.putIntegerArrayList("island.superx.rightInfo.waveColor", waveColors);
                break;
            }
            case TPL_PROGRESS: {
                right.putInt("island.superx.rightInfo.progressValue", pct);
                right.putInt("island.superx.rightInfo.progressState", 0);
                right.putInt("island.superx.rightInfo.progressColor", accentColor);
                break;
            }
            case TPL_LOADING: {
                right.putInt("island.superx.rightInfo.loadingColor", accentColor);
                break;
            }
            case TPL_TEXT_ICON:
            case TPL_ICON_TEXT: {
                right.putString("island.superx.rightInfo.content", rightText != null && !rightText.isEmpty() ? rightText : content);
                if (sharedIcon != null) {
                    right.putParcelable("island.superx.rightInfo.icon", sharedIcon);
                }
                break;
            }
            default: {
                right.putString("island.superx.rightInfo.capsuleContent", rightText != null && !rightText.isEmpty() ? rightText : content);
                right.putInt("island.superx.rightInfo.capsuleBgColor", accentColor);
                break;
            }
        }
        island.putBundle("island.superx.rightInfo", right);
        root.putBundle("notification.superx.island", island);

        return root;
    }

    /**
     * Graceful unmount required by Vivo's OriginOS 6 framework before cancelling the notification.
     */
    public static void unmountAndCancel(Context context, int notificationId) {
        resetThrottle();
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            ensureChannel(context);
            Bundle end = new Bundle();
            end.putInt("notification.superx.operation", OP_END);
            Notification.Builder b = new Notification.Builder(context, CHANNEL_ID)
                    .setSmallIcon(R.drawable.ic_stat_stead)
                    .addExtras(end);
            try {
                nm.notify(notificationId, b.build());
            } catch (Throwable ignored) {
            }
            nm.cancel(notificationId);
        } catch (Throwable ignored) {
        }
    }

    /**
     * Posts a 15-second native Vivo Origin Island test pill directly around the camera cutout.
     */
    public static String postTestOriginIsland(Context context) {
        JSONObject res = new JSONObject();
        try {
            ensureChannel(context);
            registerScene(context);
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) {
                res.put("ok", false);
                res.put("isVivo", PermissionsHelper.isVivo());
                res.put("message", "NotificationManager unavailable.");
                return res.toString();
            }

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                    context, TEST_NOTIFICATION_ID, openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Icon sharedIcon = Icon.createWithResource(context, R.drawable.ic_stat_stead);
            sChangeRecord++;
            Bundle superX = buildSuperXBundle(
                    "Stead Study",
                    "24:18",
                    "Synced to Vivo Origin Island · auto-clears in 15s",
                    "Stead",
                    "24:18",
                    TPL_PROGRESS,
                    true,
                    68,
                    IslandState.COLOR_MIND,
                    sharedIcon,
                    sChangeRecord
            );

            Notification.Builder builder = new Notification.Builder(context, CHANNEL_ID)
                    .setSmallIcon(R.drawable.ic_stat_stead)
                    .setContentTitle("Stead · Origin Island Sync")
                    .setContentText("24:18 remaining · Deep focus active")
                    .setContentIntent(pi)
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setVisibility(Notification.VISIBILITY_PUBLIC)
                    .setColor(IslandState.COLOR_MIND)
                    .setCategory(Notification.CATEGORY_PROGRESS)
                    .setShowWhen(true)
                    .setUsesChronometer(true)
                    .setChronometerCountDown(true)
                    .setWhen(System.currentTimeMillis() + (24L * 60L + 18L) * 1000L)
                    .addExtras(superX);

            nm.notify(TEST_NOTIFICATION_ID, builder.build());

            // Graceful unmount with operation=2 after 15s so the test pill vanishes cleanly
            final Context appCtx = context.getApplicationContext();
            if (sPendingTestUnmount != null) {
                MAIN_HANDLER.removeCallbacks(sPendingTestUnmount);
            }
            sPendingTestUnmount = () -> {
                sPendingTestUnmount = null;
                unmountAndCancel(appCtx, TEST_NOTIFICATION_ID);
            };
            MAIN_HANDLER.postDelayed(sPendingTestUnmount, 15_000L);

            boolean vivo = PermissionsHelper.isVivo();
            res.put("ok", true);
            res.put("isVivo", vivo);
            res.put("sceneRegistered", sSceneRegistered);
            res.put("message", vivo
                    ? "Origin Island pill sent (SuperX scene TRAIN" + (sSceneRegistered ? ", registered" : "") + "). Auto-clears in 15s."
                    : "SuperX Origin Island payload posted (renders on Vivo/iQOO OriginOS 6; standard notification elsewhere).");
        } catch (SecurityException se) {
            try {
                res.put("ok", false);
                res.put("isVivo", PermissionsHelper.isVivo());
                res.put("message", "Grant Notifications permission first.");
            } catch (Throwable ignored) {
            }
        } catch (Throwable t) {
            try {
                res.put("ok", false);
                res.put("isVivo", PermissionsHelper.isVivo());
                res.put("message", "Could not post Origin Island test: " + t.getClass().getSimpleName());
            } catch (Throwable ignored) {
            }
        }
        return res.toString();
    }

    private static int resolveTemplateId(IslandState.ActivityItem item, int pct, String templatePref) {
        if ("rhythm".equals(templatePref)) return TPL_RHYTHM;
        if ("progress".equals(templatePref)) return TPL_PROGRESS;
        if ("capsule".equals(templatePref)) return TPL_CAPSULE;
        if ("text_icon".equals(templatePref)) return TPL_TEXT_ICON;

        // Smart default ("auto"): best OriginOS 6 visual shape per life pillar
        if ("run".equals(item.type)) {
            return (item.targetSec > 0 && pct > 0 && pct < 100) ? TPL_PROGRESS : TPL_RHYTHM;
        }
        if ("sleep".equals(item.type)) {
            return TPL_RHYTHM;
        }
        if ("detox".equals(item.type)) {
            return (pct > 0 && pct < 100) ? TPL_PROGRESS : TPL_CAPSULE;
        }
        // Study / deep work
        return (pct > 0 && pct < 100) ? TPL_PROGRESS : TPL_TEXT_ICON;
    }

    private static String shortTitle(IslandState.ActivityItem item) {
        if (item == null || item.label == null || item.label.isEmpty()) return "Stead";
        return item.label.length() > 16 ? item.label.substring(0, 15).trim() + "…" : item.label;
    }

    private static String shortLeftText(IslandState.ActivityItem item) {
        if (item == null) return "Stead";
        if ("run".equals(item.type)) {
            return item.distanceKm >= 0.05
                    ? String.format(Locale.US, "%.1fkm", item.distanceKm)
                    : "Run";
        }
        if ("sleep".equals(item.type)) return "Rest";
        if ("detox".equals(item.type)) return "Detox";
        if (item.label == null || item.label.isEmpty()) return "Study";
        String first = item.label.trim().split("\\s+")[0];
        return first.length() > 8 ? first.substring(0, 8) : first;
    }
}
