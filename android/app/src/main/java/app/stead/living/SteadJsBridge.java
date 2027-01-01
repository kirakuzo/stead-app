package app.stead.living;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/**
 * Exposed to JS as `window.SteadAndroidBridge`.
 * Implements the full v2.0.0 contract (#28) verbatim. Never throws uncaught exceptions into JS.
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
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void setOverlayEnabled(boolean enabled) {
        try {
            activity.runOnUiThread(() -> activity.handleSetOverlayEnabled(enabled));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void setTheme(String theme) {
        try {
            String resolved = "evening".equals(theme) ? "evening" : "day";
            activity.runOnUiThread(() -> activity.applySystemBarTheme(resolved));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void triggerHaptic(String type) {
        try {
            activity.runOnUiThread(() -> activity.performHaptic(type));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void openUsageSettings() {
        try {
            activity.runOnUiThread(() -> PermissionsHelper.openUsageSettings(activity));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void openOverlaySettings() {
        try {
            activity.runOnUiThread(() -> PermissionsHelper.openOverlaySettings(activity));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void openLiveUpdateSettings() {
        try {
            activity.runOnUiThread(() -> PermissionsHelper.openLiveUpdateSettings(activity));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void openOriginIslandSettings() {
        try {
            activity.runOnUiThread(() -> PermissionsHelper.openOriginIslandSettings(activity));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void openBatteryOptimizationSettings() {
        try {
            activity.runOnUiThread(() -> PermissionsHelper.openBatteryOptimizationSettings(activity));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void openAutostartSettings() {
        try {
            activity.runOnUiThread(() -> PermissionsHelper.openAutostartSettings(activity));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void openExactAlarmSettings() {
        try {
            activity.runOnUiThread(() -> PermissionsHelper.openExactAlarmSettings(activity));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void openAppInfoSettings() {
        try {
            activity.runOnUiThread(() -> PermissionsHelper.openAppInfoSettings(activity));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void requestAndroidPermissions() {
        try {
            activity.runOnUiThread(activity::requestRuntimePermissions);
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public String getAndroidInfo() {
        try {
            return buildAndroidInfoJson(activity);
        } catch (Throwable e) {
            return "{\"isAndroid\":true,\"apiLevel\":" + Build.VERSION.SDK_INT + "}";
        }
    }

    @JavascriptInterface
    public boolean dbSaveState(String json) {
        try {
            if (json == null || json.length() > 5_000_000) return false;
            boolean ok = SteadDatabase.getInstance(activity).put(SteadDatabase.KEY_APP_STATE, json);
            if (ok) SteadWidgetProvider.refreshAll(activity);
            return ok;
        } catch (Throwable ignored) {
            return false;
        }
    }

    @JavascriptInterface
    public String dbLoadState() {
        try {
            String raw = SteadDatabase.getInstance(activity).get(SteadDatabase.KEY_APP_STATE, "");
            return raw == null ? "" : raw;
        } catch (Throwable ignored) {
            return "";
        }
    }

    @JavascriptInterface
    public String getUsageStats() {
        try {
            return UsageStatsHelper.queryUsageSnapshotJson(activity);
        } catch (Throwable ignored) {
            return "{\"granted\":false,\"topApps\":[]}";
        }
    }

    @JavascriptInterface
    public void setIslandConfig(String configJson) {
        try {
            activity.runOnUiThread(() -> activity.handleSetIslandConfig(configJson));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void showAlignmentGuide(int durationMs) {
        try {
            activity.runOnUiThread(() -> activity.handleShowAlignmentGuide(durationMs));
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public String testLiveUpdate() {
        try {
            return AtomicIslandService.postTestLiveUpdate(activity);
        } catch (Throwable ignored) {
            return "{\"ok\":false,\"promoted\":false,\"hasPromotableCharacteristics\":false,\"message\":\"Test failed.\"}";
        }
    }

    @JavascriptInterface
    public String testOriginIsland() {
        try {
            return OriginIslandSender.postTestOriginIsland(activity);
        } catch (Throwable ignored) {
            return "{\"ok\":false,\"isVivo\":false,\"message\":\"Origin Island test failed.\"}";
        }
    }

    @JavascriptInterface
    public void syncAlarms(String alarmsJson) {
        try {
            AlarmScheduler.saveAndSchedule(activity, alarmsJson);
        } catch (Throwable ignored) {
        }
    }

    @JavascriptInterface
    public void refreshWidget() {
        try {
            SteadWidgetProvider.refreshAll(activity);
        } catch (Throwable ignored) {
        }
    }

    public static String buildAndroidInfoJson(Context context) {
        JSONObject obj = new JSONObject();
        try {
            String versionName = "2.1.0";
            long versionCode = 4L;
            try {
                PackageInfo pi = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
                if (pi != null) {
                    if (pi.versionName != null) versionName = pi.versionName;
                    versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                            ? Api28PkgHelper.longVersionCode(pi)
                            : legacyVersionCode(pi);
                }
            } catch (PackageManager.NameNotFoundException ignored) {
            }

            boolean overlayGranted = PermissionsHelper.isOverlayGranted(context);
            boolean notificationsGranted = PermissionsHelper.isNotificationsGranted(context);
            boolean promotedGranted = PermissionsHelper.isPromotedNotificationsGranted(context);
            boolean usageGranted = PermissionsHelper.isUsageStatsGranted(context);
            boolean batteryIgnored = PermissionsHelper.isBatteryOptimizationIgnored(context);
            boolean exactAlarmGranted = PermissionsHelper.isExactAlarmGranted(context);
            boolean activityGranted = PermissionsHelper.isActivityRecognitionGranted(context);
            boolean stepsSupported = StepTracker.isSensorAvailable(context);
            boolean overlayEnabled = AtomicIslandService.isOverlayPrefEnabled(context) && overlayGranted;
            boolean sqliteReady = SteadDatabase.getInstance(context).isReady();
            boolean isVivo = PermissionsHelper.isVivo();
            IslandState.IslandConfig ic = IslandState.IslandConfig.fromJson(
                    SteadDatabase.getInstance(context).get(SteadDatabase.KEY_ISLAND_CONFIG, "")
            );

            IslandState.CutoutMetrics cm = IslandState.CutoutMetrics.fromJson(
                    SteadDatabase.getInstance(context).get(SteadDatabase.KEY_CUTOUT_METRICS, "")
            );

            obj.put("isAndroid", true);
            obj.put("isVivo", isVivo);
            obj.put("originOsVersion", OriginIslandSender.getOriginOsVersion());
            obj.put("islandMode", ic.islandMode);
            obj.put("resolvedIslandMode", ic.resolvedMode(isVivo));
            obj.put("apiLevel", Build.VERSION.SDK_INT);
            obj.put("androidVersion", Build.VERSION.RELEASE == null ? "" : Build.VERSION.RELEASE);
            obj.put("deviceManufacturer", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER);
            obj.put("deviceModel", Build.MODEL == null ? "" : Build.MODEL);
            obj.put("appVersion", versionName);
            obj.put("versionCode", versionCode);
            obj.put("overlayGranted", overlayGranted);
            obj.put("notificationsGranted", notificationsGranted);
            obj.put("promotedNotificationsSupported", promotedGranted);
            obj.put("promotedNotificationsGranted", promotedGranted);
            obj.put("usageStatsGranted", usageGranted);
            obj.put("batteryOptimizationIgnored", batteryIgnored);
            obj.put("exactAlarmGranted", exactAlarmGranted);
            obj.put("activityRecognitionGranted", activityGranted);
            obj.put("stepsSupported", stepsSupported);
            obj.put("overlayEnabled", overlayEnabled);
            obj.put("hasDisplayCutout", cm.hasCutout);
            obj.put("cutoutCenterX", cm.centerX);
            obj.put("cutoutTopPx", cm.topPx);
            obj.put("cutoutBottomPx", cm.bottomPx);
            obj.put("cutoutWidthPx", cm.widthPx);
            obj.put("cutoutHeightPx", cm.heightPx);
            obj.put("hasPromotableCharacteristics", AtomicIslandService.isLastPromotableCharacteristics());
            obj.put("serviceRunning", AtomicIslandService.isServiceRunning());
            obj.put("sqliteReady", sqliteReady);
        } catch (Throwable ignored) {
        }
        return obj.toString();
    }

    @SuppressWarnings("deprecation")
    private static long legacyVersionCode(PackageInfo pi) {
        return pi.versionCode;
    }

    private static final class Api28PkgHelper {
        static long longVersionCode(PackageInfo pi) {
            return pi.getLongVersionCode();
        }
    }
}
