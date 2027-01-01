package app.stead.living;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONObject;

import java.util.Calendar;

/**
 * Schedules daily humane rhythm reminders (Work Hard-Stop, Bedtime Wind-Down, Morning Phone-Free)
 * using exact alarms when permitted and safe setAndAllowWhileIdle fallback otherwise.
 */
public final class AlarmScheduler {

    public static final String KIND_WORK_STOP = "work_stop";
    public static final String KIND_BEDTIME = "bedtime";
    public static final String KIND_MORNING = "morning";

    private static final int REQ_WORK_STOP = 3101;
    private static final int REQ_BEDTIME = 3102;
    private static final int REQ_MORNING = 3103;

    private AlarmScheduler() {}

    public static void saveAndSchedule(Context context, String alarmsJson) {
        if (alarmsJson == null || alarmsJson.trim().isEmpty()) return;
        SteadDatabase.getInstance(context).put(SteadDatabase.KEY_ALARMS_CONFIG, alarmsJson);
        scheduleFromSaved(context);
    }

    public static void scheduleFromSaved(Context context) {
        String raw = SteadDatabase.getInstance(context).get(SteadDatabase.KEY_ALARMS_CONFIG, "");
        if (raw == null || raw.trim().isEmpty()) return;
        try {
            JSONObject obj = new JSONObject(raw);
            scheduleOne(context, KIND_WORK_STOP, REQ_WORK_STOP,
                    obj.optBoolean("workStopEnabled", false),
                    obj.optInt("workStopHour", 18),
                    obj.optInt("workStopMinute", 0));
            scheduleOne(context, KIND_BEDTIME, REQ_BEDTIME,
                    obj.optBoolean("bedtimeEnabled", false),
                    obj.optInt("bedtimeHour", 22),
                    obj.optInt("bedtimeMinute", 30));
            scheduleOne(context, KIND_MORNING, REQ_MORNING,
                    obj.optBoolean("morningEnabled", false),
                    obj.optInt("morningHour", 7),
                    obj.optInt("morningMinute", 0));
        } catch (Throwable ignored) {
        }
    }

    public static void scheduleNextForKind(Context context, String kind) {
        String raw = SteadDatabase.getInstance(context).get(SteadDatabase.KEY_ALARMS_CONFIG, "");
        if (raw == null || raw.trim().isEmpty()) return;
        try {
            JSONObject obj = new JSONObject(raw);
            if (KIND_WORK_STOP.equals(kind)) {
                scheduleOne(context, KIND_WORK_STOP, REQ_WORK_STOP,
                        obj.optBoolean("workStopEnabled", false),
                        obj.optInt("workStopHour", 18), obj.optInt("workStopMinute", 0));
            } else if (KIND_BEDTIME.equals(kind)) {
                scheduleOne(context, KIND_BEDTIME, REQ_BEDTIME,
                        obj.optBoolean("bedtimeEnabled", false),
                        obj.optInt("bedtimeHour", 22), obj.optInt("bedtimeMinute", 30));
            } else if (KIND_MORNING.equals(kind)) {
                scheduleOne(context, KIND_MORNING, REQ_MORNING,
                        obj.optBoolean("morningEnabled", false),
                        obj.optInt("morningHour", 7), obj.optInt("morningMinute", 0));
            }
        } catch (Throwable ignored) {
        }
    }

    private static void scheduleOne(Context context, String kind, int reqCode, boolean enabled, int hour, int minute) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ReminderReceiver.ACTION_REMINDER);
        intent.putExtra(ReminderReceiver.EXTRA_KIND, kind);
        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        if (!enabled) {
            try {
                am.cancel(pi);
            } catch (Throwable ignored) {
            }
            return;
        }

        int safeHour = Math.max(0, Math.min(23, hour));
        int safeMin = Math.max(0, Math.min(59, minute));
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, safeHour);
        next.set(Calendar.MINUTE, safeMin);
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis() + 5000L) {
            next.add(Calendar.DAY_OF_YEAR, 1);
        }
        long triggerAt = next.getTimeInMillis();

        try {
            boolean exactOk = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || PermissionsHelper.isExactAlarmGranted(context);
            if (exactOk) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            }
        } catch (SecurityException se) {
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            } catch (Throwable ignored) {
            }
        } catch (Throwable ignored) {
        }
    }
}
