package app.stead.living;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Non-exported receiver routing PendingIntent button clicks from Android 16 Live Update
 * notifications straight into AtomicIslandService and MainActivity/WebView.
 */
public final class IslandActionReceiver extends BroadcastReceiver {

    public static final String ACTION_ISLAND_CONTROL = "app.stead.living.ACTION_ISLAND_CONTROL";
    public static final String EXTRA_TYPE = "island_type";
    public static final String EXTRA_ACTION = "island_action";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_ISLAND_CONTROL.equals(intent.getAction())) return;
        String type = intent.getStringExtra(EXTRA_TYPE);
        String action = intent.getStringExtra(EXTRA_ACTION);
        if (type == null || action == null) return;

        Intent serviceIntent = new Intent(context, AtomicIslandService.class);
        serviceIntent.setAction(AtomicIslandService.CMD_ACTION);
        serviceIntent.putExtra(EXTRA_TYPE, type);
        serviceIntent.putExtra(EXTRA_ACTION, action);
        try {
            context.startService(serviceIntent);
        } catch (IllegalStateException ignored) {
            // If service was stopped externally, forward directly to UI callback if alive
            MainActivity.dispatchActionToWeb(type, action);
        }
    }
}
