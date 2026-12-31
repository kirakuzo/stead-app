package app.stead.living;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;

/**
 * Hardware step counter tracker active strictly during running Run sessions.
 * Preserves accumulated steps across Pause/Resume while resetting the sensor baseline so
 * steps taken while paused are excluded and step counts never jump backwards.
 */
public final class StepTracker implements SensorEventListener {

    public interface Listener {
        void onSteps(int totalRunSteps, double estimatedKm);
    }

    private static final double KM_PER_STEP = 0.00078;

    private final Context context;
    private final SensorManager sensorManager;
    private final Sensor stepSensor;
    private final Listener listener;

    private boolean registered = false;
    private float baseline = -1f;
    private int accumulatedSteps = 0;
    private int lastReportedSteps = 0;

    public StepTracker(Context context, Listener listener) {
        this.context = context.getApplicationContext();
        this.sensorManager = (SensorManager) this.context.getSystemService(Context.SENSOR_SERVICE);
        this.stepSensor = sensorManager != null ? sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) : null;
        this.listener = listener;
    }

    public boolean isSupported() {
        return stepSensor != null;
    }

    public static boolean isSensorAvailable(Context context) {
        SensorManager sm = (SensorManager) context.getApplicationContext().getSystemService(Context.SENSOR_SERVICE);
        return sm != null && sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null;
    }

    public static boolean hasPermission(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return true;
        return context.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
    }

    public void start() {
        if (registered || sensorManager == null || stepSensor == null) return;
        if (!hasPermission(context)) return;
        try {
            registered = sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_UI);
        } catch (SecurityException ignored) {
            registered = false;
        }
    }

    /**
     * Pauses tracking while keeping accumulatedSteps intact.
     * Clears sensor baseline so steps taken during pause are not counted on resume.
     */
    public void pause() {
        stop();
        accumulatedSteps = Math.max(accumulatedSteps, lastReportedSteps);
        baseline = -1f;
    }

    /**
     * Seeds minimum accumulated steps from synced JS state (e.g. after process restart).
     */
    public void seedSteps(int existingSteps) {
        if (existingSteps > lastReportedSteps) {
            lastReportedSteps = existingSteps;
            accumulatedSteps = Math.max(accumulatedSteps, existingSteps);
            baseline = -1f;
        }
    }

    /**
     * Full reset called only when no Run activity exists anymore.
     */
    public void reset() {
        stop();
        baseline = -1f;
        accumulatedSteps = 0;
        lastReportedSteps = 0;
    }

    public void stop() {
        if (!registered || sensorManager == null) return;
        try {
            sensorManager.unregisterListener(this);
        } catch (Exception ignored) {
        }
        registered = false;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.sensor == null || event.sensor.getType() != Sensor.TYPE_STEP_COUNTER) return;
        if (event.values == null || event.values.length == 0) return;
        float total = event.values[0];
        if (baseline < 0f) {
            baseline = total;
        }
        int sessionDelta = Math.max(0, Math.round(total - baseline));
        int combined = accumulatedSteps + sessionDelta;
        if (combined != lastReportedSteps) {
            lastReportedSteps = combined;
            double km = Math.round(combined * KM_PER_STEP * 100.0) / 100.0;
            if (listener != null) listener.onSteps(combined, km);
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Not needed for TYPE_STEP_COUNTER
    }
}
