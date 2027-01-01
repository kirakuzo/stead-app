package app.stead.living;

import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Real UsageStatsManager query helper computing non-double-counted foreground screen time
 * (Today & Yesterday), brainrot/short-form app minutes, pickups, and active distracting app
 * detection without requiring QUERY_ALL_PACKAGES.
 */
public final class UsageStatsHelper {

    public static final class ForegroundApp {
        public final String packageName;
        public final String label;
        public final boolean isBrainrot;

        public ForegroundApp(String packageName, String label, boolean isBrainrot) {
            this.packageName = packageName;
            this.label = label;
            this.isBrainrot = isBrainrot;
        }
    }

    private static final Map<String, String> BRAINROT_LABELS = new HashMap<>();
    private static final Set<String> IGNORED_PACKAGES = new HashSet<>();

    static {
        BRAINROT_LABELS.put("com.instagram.android", "Instagram");
        BRAINROT_LABELS.put("com.google.android.youtube", "YouTube");
        BRAINROT_LABELS.put("com.zhiliaoapp.musically", "TikTok");
        BRAINROT_LABELS.put("com.ss.android.ugc.trill", "TikTok");
        BRAINROT_LABELS.put("com.snapchat.android", "Snapchat");
        BRAINROT_LABELS.put("com.reddit.frontpage", "Reddit");
        BRAINROT_LABELS.put("com.twitter.android", "X");
        BRAINROT_LABELS.put("com.facebook.katana", "Facebook");
        BRAINROT_LABELS.put("in.mohalla.video", "Moj");
        BRAINROT_LABELS.put("com.eterno.shortvideos", "Josh");
        BRAINROT_LABELS.put("in.mohalla.sharechat", "ShareChat");
        BRAINROT_LABELS.put("com.instagram.barcelona", "Threads");
        BRAINROT_LABELS.put("com.netflix.mediaclient", "Netflix");
        BRAINROT_LABELS.put("in.startv.hotstar", "JioHotstar");
        BRAINROT_LABELS.put("com.amazon.avod.thirdpartyclient", "Prime Video");
        BRAINROT_LABELS.put("tv.twitch.android.app", "Twitch");

        IGNORED_PACKAGES.add("app.stead.living");
        IGNORED_PACKAGES.add("com.android.systemui");
        IGNORED_PACKAGES.add("com.android.launcher");
        IGNORED_PACKAGES.add("com.android.launcher3");
        IGNORED_PACKAGES.add("com.google.android.apps.nexuslauncher");
        IGNORED_PACKAGES.add("com.bbk.launcher2");
        IGNORED_PACKAGES.add("com.vivo.launcher");
        IGNORED_PACKAGES.add("com.vivo.upslide");
        IGNORED_PACKAGES.add("com.android.settings");
    }

    private UsageStatsHelper() {}

    public static boolean isBrainrotPackage(String pkg) {
        return pkg != null && BRAINROT_LABELS.containsKey(pkg);
    }

    public static String resolveLabel(Context context, String pkg) {
        if (pkg == null || pkg.isEmpty()) return "App";
        String mapped = BRAINROT_LABELS.get(pkg);
        if (mapped != null) return mapped;
        try {
            PackageManager pm = context.getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            CharSequence label = pm.getApplicationLabel(ai);
            if (label != null && label.length() > 0) return label.toString();
        } catch (Throwable ignored) {
        }
        String[] parts = pkg.split("\\.");
        String leaf = parts.length > 0 ? parts[parts.length - 1] : pkg;
        if (leaf.length() <= 1) return pkg;
        return leaf.substring(0, 1).toUpperCase(Locale.US) + leaf.substring(1);
    }

    public static String queryUsageSnapshotJson(Context context) {
        boolean granted = PermissionsHelper.isUsageStatsGranted(context);
        long now = System.currentTimeMillis();
        JSONObject out = new JSONObject();
        try {
            out.put("granted", granted);
            out.put("updatedAt", now);
            if (!granted) {
                out.put("todayScreenMins", 0);
                out.put("yesterdayScreenMins", 0);
                out.put("todayBrainrotMins", 0);
                out.put("yesterdayBrainrotMins", 0);
                out.put("pickupsToday", 0);
                out.put("topApps", new JSONArray());
                return out.toString();
            }

            UsageStatsManager usm = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
            if (usm == null) {
                out.put("topApps", new JSONArray());
                return out.toString();
            }

            Calendar cal = Calendar.getInstance();
            cal.set(Calendar.HOUR_OF_DAY, 0);
            cal.set(Calendar.MINUTE, 0);
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            long todayStart = cal.getTimeInMillis();
            long yesterdayStart = todayStart - 24L * 60L * 60L * 1000L;

            DayUsage today = computeWindow(usm, todayStart, now);
            DayUsage yesterday = computeWindow(usm, yesterdayStart, todayStart);

            List<Map.Entry<String, Long>> sorted = new ArrayList<>(today.perAppMs.entrySet());
            Collections.sort(sorted, (a, b) -> Long.compare(b.getValue(), a.getValue()));

            JSONArray topArr = new JSONArray();
            int limit = Math.min(8, sorted.size());
            for (int i = 0; i < limit; i++) {
                Map.Entry<String, Long> e = sorted.get(i);
                int mins = (int) Math.round(e.getValue() / 60000.0);
                if (mins <= 0) continue;
                JSONObject item = new JSONObject();
                item.put("packageName", e.getKey());
                item.put("label", resolveLabel(context, e.getKey()));
                item.put("mins", mins);
                item.put("isBrainrot", isBrainrotPackage(e.getKey()));
                topArr.put(item);
            }

            out.put("todayScreenMins", today.totalMins());
            out.put("yesterdayScreenMins", yesterday.totalMins());
            out.put("todayBrainrotMins", today.brainrotMins());
            out.put("yesterdayBrainrotMins", yesterday.brainrotMins());
            out.put("pickupsToday", today.pickups);
            out.put("topApps", topArr);

            String dateKey = String.format(Locale.US, "%04d-%02d-%02d",
                    cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH));
            SteadDatabase.getInstance(context).putUsageSnapshot(dateKey, out.toString());
        } catch (Throwable ignored) {
        }
        return out.toString();
    }

    public static ForegroundApp detectForegroundApp(Context context) {
        if (!PermissionsHelper.isUsageStatsGranted(context)) return null;
        try {
            UsageStatsManager usm = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
            if (usm == null) return null;
            long now = System.currentTimeMillis();
            UsageEvents events = usm.queryEvents(now - 25000L, now);
            if (events == null) return null;
            UsageEvents.Event ev = new UsageEvents.Event();
            String lastPkg = null;
            long lastTs = 0L;
            while (events.hasNextEvent()) {
                events.getNextEvent(ev);
                int type = ev.getEventType();
                boolean isFg = type == UsageEvents.Event.MOVE_TO_FOREGROUND
                        || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && type == UsageEvents.Event.ACTIVITY_RESUMED);
                if (isFg && ev.getTimeStamp() >= lastTs) {
                    lastTs = ev.getTimeStamp();
                    lastPkg = ev.getPackageName();
                }
            }
            if (lastPkg == null || lastPkg.isEmpty() || IGNORED_PACKAGES.contains(lastPkg)) {
                return null;
            }
            return new ForegroundApp(lastPkg, resolveLabel(context, lastPkg), isBrainrotPackage(lastPkg));
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static final class DayUsage {
        final Map<String, Long> perAppMs = new HashMap<>();
        long totalMs = 0L;
        long brainrotMs = 0L;
        int pickups = 0;

        int totalMins() {
            return (int) Math.round(totalMs / 60000.0);
        }

        int brainrotMins() {
            return (int) Math.round(brainrotMs / 60000.0);
        }
    }

    private static DayUsage computeWindow(UsageStatsManager usm, long startMs, long endMs) {
        DayUsage result = new DayUsage();
        if (endMs <= startMs) return result;
        UsageEvents events = usm.queryEvents(startMs, endMs);
        if (events == null) return result;

        UsageEvents.Event ev = new UsageEvents.Event();
        String activePkg = null;
        long activeSince = 0L;
        long lastCloseTs = 0L;
        int keyguardHiddenCount = 0;
        int gapOpenCount = 0;

        while (events.hasNextEvent()) {
            events.getNextEvent(ev);
            String pkg = ev.getPackageName();
            long ts = ev.getTimeStamp();
            int type = ev.getEventType();

            if (type == UsageEvents.Event.KEYGUARD_HIDDEN) {
                keyguardHiddenCount++;
                continue;
            }
            if (type == UsageEvents.Event.KEYGUARD_SHOWN) {
                if (activePkg != null && ts > activeSince) {
                    addSpan(result, activePkg, ts - activeSince);
                    activePkg = null;
                    lastCloseTs = ts;
                }
                continue;
            }

            boolean isResume = type == UsageEvents.Event.MOVE_TO_FOREGROUND
                    || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && type == UsageEvents.Event.ACTIVITY_RESUMED);
            boolean isPause = type == UsageEvents.Event.MOVE_TO_BACKGROUND
                    || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && type == UsageEvents.Event.ACTIVITY_PAUSED);

            if (isResume && pkg != null) {
                if (activePkg != null && !activePkg.equals(pkg) && ts > activeSince) {
                    addSpan(result, activePkg, ts - activeSince);
                }
                if (activePkg == null && lastCloseTs > 0L && (ts - lastCloseTs) > 30000L) {
                    gapOpenCount++;
                }
                activePkg = pkg;
                activeSince = ts;
            } else if (isPause && pkg != null && pkg.equals(activePkg)) {
                if (ts > activeSince) {
                    addSpan(result, activePkg, ts - activeSince);
                }
                activePkg = null;
                lastCloseTs = ts;
            }
        }

        // Attribute still-open foreground session up to window end (clamped at 20m if missed pause)
        if (activePkg != null && endMs > activeSince) {
            long tail = Math.min(endMs - activeSince, 20L * 60L * 1000L);
            addSpan(result, activePkg, tail);
        }

        result.pickups = keyguardHiddenCount > 0 ? keyguardHiddenCount : gapOpenCount;
        return result;
    }

    private static void addSpan(DayUsage out, String pkg, long durMs) {
        if (pkg == null || durMs <= 0L || IGNORED_PACKAGES.contains(pkg)) return;
        // Guard against corrupt overnight events (> 6h continuous single event)
        long clamped = Math.min(durMs, 6L * 60L * 60L * 1000L);
        long prev = out.perAppMs.containsKey(pkg) ? out.perAppMs.get(pkg) : 0L;
        out.perAppMs.put(pkg, prev + clamped);
        out.totalMs += clamped;
        if (isBrainrotPackage(pkg)) {
            out.brainrotMs += clamped;
        }
    }
}
