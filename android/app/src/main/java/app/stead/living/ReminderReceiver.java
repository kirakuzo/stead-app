package app.stead.living;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Non-exported receiver displaying calm daily rhythm notifications and rescheduling the next day.
 */
public final class ReminderReceiver extends BroadcastReceiver {

    public static final String ACTION_REMINDER = "app.stead.living.ACTION_REMINDER";
    public static final String EXTRA_KIND = "reminder_kind";
    private static final String CHANNEL_ID = "stead_reminders_v2";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_REMINDER.equals(intent.getAction())) return;
        String kind = intent.getStringExtra(EXTRA_KIND);
        if (kind == null) return;

        ensureChannel(context);
        postReminder(context, kind);
        AlarmScheduler.scheduleNextForKind(context, kind);
    }

    private void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.channel_reminders_name),
                NotificationManager.IMPORTANCE_DEFAULT
        );
        ch.setDescription(context.getString(R.string.channel_reminders_desc));
        ch.setShowBadge(true);
        nm.createNotificationChannel(ch);
    }

    private void postReminder(Context context, String kind) {
        String title;
        String body;
        int color;
        int iconRes;
        int notifId;

        if (AlarmScheduler.KIND_WORK_STOP.equals(kind)) {
            title = "Work day complete — go live.";
            body = "Close your tasks gently and step back into your evening.";
            color = IslandState.COLOR_WARM;
            iconRes = R.drawable.ic_stat_stead;
            notifId = 2101;
        } else if (AlarmScheduler.KIND_BEDTIME.equals(kind)) {
            title = "Evening Wind-Down";
            body = "Dim the lights, dock your phone outside the bedroom, and let your mind rest.";
            color = IslandState.COLOR_SLEEP;
            iconRes = R.drawable.ic_stat_sleep;
            notifId = 2102;
        } else {
            title = "Phone-Free Morning";
            body = "Give yourself the first calm minutes of the day before opening any feed.";
            color = IslandState.COLOR_DETOX;
            iconRes = R.drawable.ic_stat_detox;
            notifId = 2103;
        }

        Intent open = new Intent(context, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
                context,
                notifId,
                open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder builder = new Notification.Builder(context, CHANNEL_ID)
                .setSmallIcon(iconRes)
                .setContentTitle(title)
                .setContentText(body)
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setColor(color)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PUBLIC);

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            try {
                nm.notify(notifId, builder.build());
            } catch (SecurityException ignored) {
            }
        }
    }
}
