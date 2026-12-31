package app.stead.living;

import android.app.AppOpsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/**
 * Exposed to JS as `window.SteadAndroidBridge`.
 * Matches @web-core's bridge.js contract verbatim (#7). Never throws uncaught exceptions into JS.
 */
public final class SteadJsBridge {

    private final MainActivity activity;

    public SteadJsBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void syncIsland(String payloadJson) {
        try {
            activity.runOnUiThread(() -> activity.handleSyncIsland(payloadJson));
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public void setOverlayEnabled(boolean enabled) {
        try {
            activity.runOnUiThread(() -> activity.handleSetOverlayEnabled(enabled));
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public void setTheme(String theme) {
        try {
            String resolved = "evening".equals(theme) ? "evening" : "day";
            activity.runOnUiThread(() -> activity.applySystemBarTheme(resolved));
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public void triggerHaptic(String type) {
        try {
            activity.runOnUiThread(() -> activity.performHaptic(type));
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public void openUsageSettings() {
        try {
            activity.runOnUiThread(activity::openUsageAccessSettings);
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public void requestAndroidPermissions() {
        try {
            activity.runOnUiThread(activity::requestRuntimePermissions);
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public String getAndroidInfo() {
        try {
            return buildAndroidInfoJson(activity);
        } catch (Exception e) {
            return "{\"isAndroid\":true,\"apiLevel\":" + Build.VERSION.SDK_INT + "}";
        }
    }

    public static String buildAndroidInfoJson(Context context) {
        JSONObject obj = new JSONObject();
        try {
            String versionName = "1.0.0";
            try {
                PackageInfo pi = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
                if (pi != null && pi.versionName != null) versionName = pi.versionName;
            } catch (PackageManager.NameNotFoundException ignored) {
            }

            boolean overlayGranted = Settings.canDrawOverlays(context);
            boolean notificationsGranted = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                notificationsGranted = context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                        == PackageManager.PERMISSION_GRANTED;
            }
            boolean promotedSupported = AtomicIslandService.canPostPromoted(context);
            boolean usageGranted = isUsageStatsGranted(context);
            boolean activityGranted = StepTracker.hasPermission(context);
            boolean stepsSupported = StepTracker.isSensorAvailable(context);
            boolean overlayEnabled = AtomicIslandService.isOverlayPrefEnabled(context) && overlayGranted;

            obj.put("isAndroid", true);
            obj.put("apiLevel", Build.VERSION.SDK_INT);
            obj.put("androidVersion", Build.VERSION.RELEASE == null ? "" : Build.VERSION.RELEASE);
            obj.put("deviceManufacturer", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER);
            obj.put("deviceModel", Build.MODEL == null ? "" : Build.MODEL);
            obj.put("appVersion", versionName);
            obj.put("overlayGranted", overlayGranted);
            obj.put("notificationsGranted", notificationsGranted);
            obj.put("promotedNotificationsSupported", promotedSupported);
            obj.put("usageStatsGranted", usageGranted);
            obj.put("activityRecognitionGranted", activityGranted);
            obj.put("stepsSupported", stepsSupported);
            obj.put("overlayEnabled", overlayEnabled);
        } catch (Throwable ignored) {
        }
        return obj.toString();
    }

    @SuppressWarnings("deprecation")
    public static boolean isUsageStatsGranted(Context context) {
        try {
            AppOpsManager appOps = (AppOpsManager) context.getSystemService(Context.APP_OPS_SERVICE);
            if (appOps == null) return false;
            int mode;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                mode = appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.getPackageName());
            } else {
                mode = appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.getPackageName());
            }
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Throwable ignored) {
            return false;
        }
    }
}
