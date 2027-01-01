package app.stead.living;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/**
 * 4x2 Home Screen widget showing Today's Study, Move, Sleep, and Phone-Free metrics from
 * SteadDatabase (`stead_local.db`) with one-tap Study, Run, Detox, and Sleep launchers.
 */
public final class SteadWidgetProvider extends AppWidgetProvider {

    public static final String EXTRA_QUICK_START_TYPE = "quick_start_type";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int id : appWidgetIds) {
            appWidgetManager.updateAppWidget(id, buildRemoteViews(context));
        }
    }

    public static void refreshAll(Context context) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            if (mgr == null) return;
            ComponentName cn = new ComponentName(context, SteadWidgetProvider.class);
            int[] ids = mgr.getAppWidgetIds(cn);
            if (ids != null && ids.length > 0) {
                RemoteViews rv = buildRemoteViews(context);
                for (int id : ids) {
                    mgr.updateAppWidget(id, rv);
                }
            }
        } catch (Throwable ignored) {
        }
    }

    private static RemoteViews buildRemoteViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_stead);

        int studyMins = 0;
        double runKm = 0.0;
        double sleepHrs = 0.0;
        double phoneFreeHrs = 0.0;

        try {
            String raw = SteadDatabase.getInstance(context).get(SteadDatabase.KEY_APP_STATE, "");
            if (raw != null && !raw.isEmpty()) {
                JSONObject root = new JSONObject(raw);
                JSONObject history = root.optJSONObject("history");
                if (history != null) {
                    Calendar cal = Calendar.getInstance();
                    String todayKey = String.format(Locale.US, "%04d-%02d-%02d",
                            cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH));
                    JSONObject day = history.optJSONObject(todayKey);
                    if (day != null) {
                        studyMins = day.optInt("studyMins", 0);
                        runKm = day.optDouble("runKm", 0.0);
                        sleepHrs = day.optDouble("sleepHrs", 0.0);
                        phoneFreeHrs = day.optDouble("phoneFreeHrs", 0.0);
                    }
                }
            }
        } catch (Throwable ignored) {
        }

        views.setTextViewText(R.id.widget_study_val, studyMins >= 60
                ? String.format(Locale.US, "%.1fh", studyMins / 60.0)
                : studyMins + "m");
        views.setTextViewText(R.id.widget_run_val, String.format(Locale.US, "%.1fkm", runKm));
        views.setTextViewText(R.id.widget_sleep_val, String.format(Locale.US, "%.1fh", sleepHrs));
        views.setTextViewText(R.id.widget_detox_val, String.format(Locale.US, "%.1fh", phoneFreeHrs));

        String statusText = AtomicIslandService.isSessionActive(context)
                ? "Session live"
                : "Better than yesterday";
        views.setTextViewText(R.id.widget_status, statusText);

        views.setOnClickPendingIntent(R.id.widget_root, openIntent(context, null, 4100));
        views.setOnClickPendingIntent(R.id.widget_btn_study, openIntent(context, "study", 4101));
        views.setOnClickPendingIntent(R.id.widget_btn_run, openIntent(context, "run", 4102));
        views.setOnClickPendingIntent(R.id.widget_btn_detox, openIntent(context, "detox", 4103));
        views.setOnClickPendingIntent(R.id.widget_btn_sleep, openIntent(context, "sleep", 4104));

        return views;
    }

    private static PendingIntent openIntent(Context context, String quickStartType, int reqCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (quickStartType != null) {
            intent.putExtra(EXTRA_QUICK_START_TYPE, quickStartType);
        }
        return PendingIntent.getActivity(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
