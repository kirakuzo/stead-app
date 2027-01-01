package app.stead.living;

import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/**
 * Quick Settings tile toggling a 25-minute Deep Study + Detox Dual Atomic Island session.
 */
public final class SteadTileService extends TileService {

    @Override
    public void onStartListening() {
        super.onStartListening();
        syncTileState();
    }

    @Override
    public void onClick() {
        super.onClick();
        boolean active = AtomicIslandService.isSessionActive(this);
        if (active) {
            Intent stop = new Intent(this, AtomicIslandService.class);
            stop.setAction(AtomicIslandService.CMD_FINISH_ALL);
            try {
                startService(stop);
            } catch (Throwable ignored) {
            }
            SteadDatabase.getInstance(this).remove(SteadDatabase.KEY_ISLAND_STATE);
            SteadDatabase.getInstance(this).put(SteadDatabase.KEY_PENDING_ISLAND_ACTION,
                    "{\"action\":\"stop\",\"type\":\"all\"}");
            MainActivity.dispatchIslandStateChange("{\"action\":\"stop\",\"type\":\"all\"}");
        } else {
            IslandState dual = IslandState.createStudyDetoxDual();
            String json = dual.toJson();
            SteadDatabase.getInstance(this).put(SteadDatabase.KEY_ISLAND_STATE, json);
            SteadDatabase.getInstance(this).put(SteadDatabase.KEY_PENDING_ISLAND_ACTION,
                    "{\"action\":\"start\",\"type\":\"study\",\"label\":\"Deep Study\",\"targetSec\":1500,\"phoneAway\":true}");

            Intent svc = new Intent(this, AtomicIslandService.class);
            svc.setAction(AtomicIslandService.CMD_SYNC);
            svc.putExtra(AtomicIslandService.EXTRA_PAYLOAD, json);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(svc);
                } else {
                    startService(svc);
                }
            } catch (Throwable ignored) {
            }
            MainActivity.dispatchIslandStateChange(
                    "{\"action\":\"start\",\"type\":\"study\",\"label\":\"Deep Study\",\"targetSec\":1500,\"phoneAway\":true}"
            );
        }
        syncTileState();
    }

    private void syncTileState() {
        Tile tile = getQsTile();
        if (tile == null) return;
        boolean active = AtomicIslandService.isSessionActive(this);
        tile.setState(active ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
        tile.setLabel(active ? "Focus Active" : "Stead Focus");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            Api29SubtitleHelper.setSubtitle(tile, active ? "Tap to finish" : "25m + Detox");
        }
        tile.updateTile();
    }

    private static final class Api29SubtitleHelper {
        static void setSubtitle(Tile tile, String text) {
            tile.setSubtitle(text);
        }
    }
}
