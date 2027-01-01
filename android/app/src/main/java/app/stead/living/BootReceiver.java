package app.stead.living;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;

/**
 * Restores scheduled daily rhythm alarms and the persistent Atomic Island / punch-hole idle pill
 * after device reboot or app update (when enabled and permitted).
 */
public final class BootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            return;
        }

        try {
            AlarmScheduler.scheduleFromSaved(context);
        } catch (Throwable ignored) {
        }

        try {
            SteadDatabase db = SteadDatabase.getInstance(context);
            String savedIsland = db.get(SteadDatabase.KEY_ISLAND_STATE, "");
            IslandState state = IslandState.fromJson(savedIsland);
            IslandState.IslandConfig cfg = IslandState.IslandConfig.fromJson(
                    db.get(SteadDatabase.KEY_ISLAND_CONFIG, "")
            );
            boolean shouldRestore = !state.isEmpty()
                    || (cfg.idlePillEnabled && AtomicIslandService.isOverlayPrefEnabled(context) && Settings.canDrawOverlays(context));
            if (shouldRestore) {
                Intent svc = new Intent(context, AtomicIslandService.class);
                svc.setAction(AtomicIslandService.CMD_RESTORE);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(svc);
                } else {
                    context.startService(svc);
                }
            }
        } catch (Throwable ignored) {
        }
    }
}
