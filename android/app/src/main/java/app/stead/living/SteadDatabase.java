package app.stead.living;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

/**
 * Local SQLite database (`stead_local.db`) backing persistent app state, active Atomic Island
 * session recovery (across task removal / reboot), punch-hole calibration config, cutout metrics,
 * alarm config, and UsageStats snapshots.
 */
public final class SteadDatabase extends SQLiteOpenHelper {

    public static final String DB_NAME = "stead_local.db";
    private static final int DB_VERSION = 1;

    public static final String KEY_APP_STATE = "app_state";
    public static final String KEY_ISLAND_STATE = "island_state";
    public static final String KEY_ISLAND_CONFIG = "island_config";
    public static final String KEY_ALARMS_CONFIG = "alarms_config";
    public static final String KEY_CUTOUT_METRICS = "cutout_metrics";
    public static final String KEY_PENDING_ISLAND_ACTION = "pending_island_action";

    private static volatile SteadDatabase instance;

    public static SteadDatabase getInstance(Context context) {
        if (instance == null) {
            synchronized (SteadDatabase.class) {
                if (instance == null) {
                    instance = new SteadDatabase(context.getApplicationContext());
                }
            }
        }
        return instance;
    }

    private SteadDatabase(Context context) {
        super(context, DB_NAME, null, DB_VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL(
                "CREATE TABLE IF NOT EXISTS kv_store (" +
                        "key TEXT PRIMARY KEY, " +
                        "value TEXT NOT NULL, " +
                        "updated_at INTEGER NOT NULL" +
                        ")"
        );
        db.execSQL(
                "CREATE TABLE IF NOT EXISTS usage_snapshots (" +
                        "date_key TEXT PRIMARY KEY, " +
                        "payload_json TEXT NOT NULL, " +
                        "updated_at INTEGER NOT NULL" +
                        ")"
        );
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        onCreate(db);
    }

    public boolean isReady() {
        try {
            SQLiteDatabase db = getReadableDatabase();
            return db != null && db.isOpen();
        } catch (Throwable ignored) {
            return false;
        }
    }

    public synchronized boolean put(String key, String value) {
        if (key == null) return false;
        try {
            SQLiteDatabase db = getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("key", key);
            cv.put("value", value == null ? "" : value);
            cv.put("updated_at", System.currentTimeMillis());
            db.insertWithOnConflict("kv_store", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public synchronized String get(String key, String fallback) {
        if (key == null) return fallback;
        Cursor cursor = null;
        try {
            SQLiteDatabase db = getReadableDatabase();
            cursor = db.query("kv_store", new String[]{"value"}, "key = ?", new String[]{key}, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                return cursor.getString(0);
            }
        } catch (Throwable ignored) {
        } finally {
            if (cursor != null) {
                try {
                    cursor.close();
                } catch (Throwable ignored) {
                }
            }
        }
        return fallback;
    }

    public synchronized void remove(String key) {
        if (key == null) return;
        try {
            getWritableDatabase().delete("kv_store", "key = ?", new String[]{key});
        } catch (Throwable ignored) {
        }
    }

    public synchronized boolean putUsageSnapshot(String dateKey, String payloadJson) {
        if (dateKey == null || payloadJson == null) return false;
        try {
            SQLiteDatabase db = getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("date_key", dateKey);
            cv.put("payload_json", payloadJson);
            cv.put("updated_at", System.currentTimeMillis());
            db.insertWithOnConflict("usage_snapshots", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public synchronized String getUsageSnapshot(String dateKey) {
        if (dateKey == null) return "";
        Cursor cursor = null;
        try {
            SQLiteDatabase db = getReadableDatabase();
            cursor = db.query("usage_snapshots", new String[]{"payload_json"}, "date_key = ?", new String[]{dateKey}, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                return cursor.getString(0);
            }
        } catch (Throwable ignored) {
        } finally {
            if (cursor != null) {
                try {
                    cursor.close();
                } catch (Throwable ignored) {
                }
            }
        }
        return "";
    }
}
