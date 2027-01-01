package app.stead.living;

import android.Manifest;
import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.os.Process;
import android.provider.Settings;

import java.util.Locale;

/**
 * Checks all Android 16 / OriginOS 6 permission states and launches safe OEM settings intents
 * with layered fallbacks. Isolates API 29/31/33/36 framework calls strictly inside nested helpers.
 */
public final class PermissionsHelper {

    private PermissionsHelper() {}

    public static boolean isVivo() {
        String mfg = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase(Locale.US);
        String brand = Build.BRAND == null ? "" : Build.BRAND.toLowerCase(Locale.US);
        return mfg.contains("vivo") || mfg.contains("iqoo") || brand.contains("vivo") || brand.contains("iqoo");
    }

    public static boolean isNotificationsGranted(Context context) {
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            boolean enabled = nm == null || nm.areNotificationsEnabled();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                return enabled && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                        == PackageManager.PERMISSION_GRANTED;
            }
            return enabled;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isPromotedNotificationsGranted(Context context) {
        if (Build.VERSION.SDK_INT < 36) return false;
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && Api36PromoHelper.canPostPromoted(nm);
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isOverlayGranted(Context context) {
        try {
            return Settings.canDrawOverlays(context);
        } catch (Throwable ignored) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    public static boolean isUsageStatsGranted(Context context) {
        try {
            AppOpsManager appOps = (AppOpsManager) context.getSystemService(Context.APP_OPS_SERVICE);
            if (appOps == null) return false;
            int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? Api29AppOpsHelper.checkUsageOp(appOps, context.getPackageName())
                    : appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.getPackageName());
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isBatteryOptimizationIgnored(Context context) {
        try {
            PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            return pm != null && pm.isIgnoringBatteryOptimizations(context.getPackageName());
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isExactAlarmGranted(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            return am != null && Api31AlarmHelper.canScheduleExactAlarms(am);
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isActivityRecognitionGranted(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return true;
        try {
            return context.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION)
                    == PackageManager.PERMISSION_GRANTED;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static void openOverlaySettings(Context context) {
        Intent primary = new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + context.getPackageName())
        );
        if (!tryStart(context, primary)) {
            openAppInfoSettings(context);
        }
    }

    public static void openUsageSettings(Context context) {
        Intent scoped = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        scoped.setData(Uri.parse("package:" + context.getPackageName()));
        if (tryStart(context, scoped)) return;
        if (tryStart(context, new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))) return;
        tryStart(context, new Intent(Settings.ACTION_SETTINGS));
    }

    public static void openLiveUpdateSettings(Context context) {
        if (Build.VERSION.SDK_INT >= 36) {
            Intent promo = Api36PromoHelper.buildPromotionIntent(context.getPackageName());
            if (tryStart(context, promo)) return;
        }
        Intent notif = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
        notif.putExtra(Settings.EXTRA_APP_PACKAGE, context.getPackageName());
        if (tryStart(context, notif)) return;
        openAppInfoSettings(context);
    }

    public static void openOriginIslandSettings(Context context) {
        String[][] vivoIslandTargets = new String[][]{
                {"com.android.settings", "com.vivo.settings.notification.OriginIslandSettingsActivity"},
                {"com.android.settings", "com.vivo.settings.AtomicIslandSettingsActivity"},
                {"com.android.settings", "com.android.settings.Settings$NotificationAndStatusBarActivity"},
                {"com.vivo.systemuiplugin", "com.vivo.systemuiplugin.island.IslandSettingsActivity"}
        };
        for (String[] target : vivoIslandTargets) {
            Intent i = new Intent();
            i.setComponent(new ComponentName(target[0], target[1]));
            if (tryStart(context, i)) return;
        }
        openLiveUpdateSettings(context);
    }

    public static void openBatteryOptimizationSettings(Context context) {
        Intent req = new Intent(
                Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                Uri.parse("package:" + context.getPackageName())
        );
        if (tryStart(context, req)) return;
        if (tryStart(context, new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))) return;
        openAppInfoSettings(context);
    }

    public static void openAutostartSettings(Context context) {
        String[][] vivoTargets = new String[][]{
                {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
                {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"},
                {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"},
                {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.PurviewTabActivity"}
        };
        for (String[] target : vivoTargets) {
            Intent i = new Intent();
            i.setComponent(new ComponentName(target[0], target[1]));
            if (tryStart(context, i)) return;
        }
        openAppInfoSettings(context);
    }

    public static void openExactAlarmSettings(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Intent exact = Api31AlarmHelper.buildExactAlarmIntent(context.getPackageName());
            if (tryStart(context, exact)) return;
        }
        openAppInfoSettings(context);
    }

    public static void openAppInfoSettings(Context context) {
        Intent info = new Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + context.getPackageName())
        );
        if (!tryStart(context, info)) {
            tryStart(context, new Intent(Settings.ACTION_SETTINGS));
        }
    }

    private static boolean tryStart(Context context, Intent intent) {
        if (intent == null) return false;
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    // --- Strictly isolated API helpers ---

    private static final class Api29AppOpsHelper {
        static int checkUsageOp(AppOpsManager appOps, String pkg) {
            return appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), pkg);
        }
    }

    private static final class Api31AlarmHelper {
        static boolean canScheduleExactAlarms(AlarmManager am) {
            return am.canScheduleExactAlarms();
        }

        static Intent buildExactAlarmIntent(String pkg) {
            return new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + pkg));
        }
    }

    private static final class Api36PromoHelper {
        static boolean canPostPromoted(NotificationManager nm) {
            return nm.canPostPromotedNotifications();
        }

        static Intent buildPromotionIntent(String pkg) {
            Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_PROMOTION_SETTINGS);
            i.putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
            return i;
        }
    }
}
