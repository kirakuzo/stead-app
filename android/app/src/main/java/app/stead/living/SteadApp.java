package app.stead.living;

import android.app.Application;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

import java.io.PrintWriter;
import java.io.StringWriter;

/**
 * Installs a last-resort uncaught exception handler so any unexpected OEM/runtime crash
 * displays a calm diagnostic screen with the exact stack trace instead of silently vanishing.
 */
public final class SteadApp extends Application {

    private static final String TAG = "SteadApp";
    private static final String PREFS = "stead_crash_prefs";
    private static final String KEY_LAST_CRASH = "last_crash";

    @Override
    public void onCreate() {
        super.onCreate();
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, throwable) -> {
            try {
                String report = formatCrashReport(thread, throwable);
                Log.e(TAG, report);
                getSharedPreferences(PREFS, MODE_PRIVATE)
                        .edit()
                        .putString(KEY_LAST_CRASH, report)
                        .commit();

                Intent intent = new Intent(this, CrashActivity.class);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
                intent.putExtra(CrashActivity.EXTRA_REPORT, report);
                startActivity(intent);
            } catch (Throwable ignored) {
                if (previous != null) {
                    previous.uncaughtException(thread, throwable);
                    return;
                }
            }
            android.os.Process.killProcess(android.os.Process.myPid());
            System.exit(10);
        });
    }

    public static String formatCrashReport(Thread thread, Throwable throwable) {
        StringWriter sw = new StringWriter();
        PrintWriter pw = new PrintWriter(sw);
        pw.println("Stead v2.0.0 Crash Report");
        pw.println("Device: " + Build.MANUFACTURER + " " + Build.MODEL);
        pw.println("Android: " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")");
        pw.println("Thread: " + (thread != null ? thread.getName() : "unknown"));
        pw.println();
        if (throwable != null) {
            throwable.printStackTrace(pw);
        } else {
            pw.println("Unknown error");
        }
        pw.flush();
        return sw.toString();
    }
}
