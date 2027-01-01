package app.stead.living;

import android.graphics.Color;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * Snapshot of active Atomic Island sessions plus v2.0.0 IslandConfig & DisplayCutout metrics.
 * Supports full JSON round-tripping for SQLite persistence across task removal and reboots.
 */
public final class IslandState {

    public static final int COLOR_MIND = 0xFF1F6F63;   // Deep Eucalyptus — Study & Deep Work
    public static final int COLOR_MOVE = 0xFFC85A32;   // Vital Terracotta — Running & Fitness
    public static final int COLOR_KNOW = 0xFF2E456B;   // Slate Ink — Knowledge
    public static final int COLOR_SLEEP = 0xFF4E5673;  // Dusk Slate — Sleep & Recovery
    public static final int COLOR_WARM = 0xFFB87A19;   // Honey Amber — Warm Cutoff
    public static final int COLOR_DETOX = 0xFF3F6A3B;  // Botanical Olive — Anti-Brainrot & Detox

    public static final class IslandConfig {
        public final float yOffsetDp;
        public final float cameraGapDp;
        public final float widthScale;
        public final boolean idlePillEnabled;
        public final boolean brainrotNudge;
        public final boolean liveUpdateEnabled;
        public final String islandMode;
        public final String originIslandTemplate;

        public IslandConfig(
                float yOffsetDp,
                float cameraGapDp,
                float widthScale,
                boolean idlePillEnabled,
                boolean brainrotNudge,
                boolean liveUpdateEnabled,
                String islandMode,
                String originIslandTemplate
        ) {
            this.yOffsetDp = clamp(yOffsetDp, -20f, 30f);
            this.cameraGapDp = clamp(cameraGapDp, 0f, 72f);
            this.widthScale = clamp(widthScale, 0.8f, 1.25f);
            this.idlePillEnabled = idlePillEnabled;
            this.brainrotNudge = brainrotNudge;
            this.liveUpdateEnabled = liveUpdateEnabled;
            this.islandMode = normalizeMode(islandMode);
            this.originIslandTemplate = normalizeTemplate(originIslandTemplate);
        }

        public static String normalizeMode(String raw) {
            if (raw == null) return "auto";
            String m = raw.trim().toLowerCase(Locale.US);
            if ("origin".equals(m) || "liveupdate".equals(m) || "overlay".equals(m) || "both".equals(m)) {
                return m;
            }
            return "auto";
        }

        public static String normalizeTemplate(String raw) {
            if (raw == null) return "auto";
            String t = raw.trim().toLowerCase(Locale.US);
            if ("progress".equals(t) || "rhythm".equals(t) || "capsule".equals(t) || "text_icon".equals(t)) {
                return t;
            }
            return "auto";
        }

        public String resolvedMode(boolean isVivo) {
            if ("auto".equals(islandMode)) {
                return isVivo ? "origin" : "liveupdate";
            }
            return islandMode;
        }

        public static IslandConfig defaults() {
            return new IslandConfig(0f, 38f, 1.0f, true, true, true, "auto", "auto");
        }

        public static IslandConfig fromJson(String json) {
            if (json == null || json.trim().isEmpty()) return defaults();
            try {
                JSONObject o = new JSONObject(json);
                return new IslandConfig(
                        (float) o.optDouble("yOffsetDp", 0.0),
                        (float) o.optDouble("cameraGapDp", 38.0),
                        (float) o.optDouble("widthScale", 1.0),
                        o.optBoolean("idlePillEnabled", true),
                        o.optBoolean("brainrotNudge", true),
                        o.optBoolean("liveUpdateEnabled", true),
                        o.optString("islandMode", "auto"),
                        o.optString("originIslandTemplate", "auto")
                );
            } catch (Throwable ignored) {
                return defaults();
            }
        }

        public String toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("yOffsetDp", yOffsetDp);
                o.put("cameraGapDp", cameraGapDp);
                o.put("widthScale", widthScale);
                o.put("idlePillEnabled", idlePillEnabled);
                o.put("brainrotNudge", brainrotNudge);
                o.put("liveUpdateEnabled", liveUpdateEnabled);
                o.put("islandMode", islandMode);
                o.put("originIslandTemplate", originIslandTemplate);
            } catch (Throwable ignored) {
            }
            return o.toString();
        }
    }

    public static final class CutoutMetrics {
        public final boolean hasCutout;
        public final int centerX;
        public final int topPx;
        public final int bottomPx;
        public final int widthPx;
        public final int heightPx;

        public CutoutMetrics(boolean hasCutout, int centerX, int topPx, int bottomPx, int widthPx, int heightPx) {
            this.hasCutout = hasCutout;
            this.centerX = centerX;
            this.topPx = topPx;
            this.bottomPx = bottomPx;
            this.widthPx = widthPx;
            this.heightPx = heightPx;
        }

        public static CutoutMetrics none() {
            return new CutoutMetrics(false, 0, 0, 0, 0, 0);
        }

        public static CutoutMetrics fromJson(String json) {
            if (json == null || json.trim().isEmpty()) return none();
            try {
                JSONObject o = new JSONObject(json);
                return new CutoutMetrics(
                        o.optBoolean("hasDisplayCutout", false),
                        o.optInt("cutoutCenterX", 0),
                        o.optInt("cutoutTopPx", 0),
                        o.optInt("cutoutBottomPx", 0),
                        o.optInt("cutoutWidthPx", 0),
                        o.optInt("cutoutHeightPx", 0)
                );
            } catch (Throwable ignored) {
                return none();
            }
        }

        public String toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("hasDisplayCutout", hasCutout);
                o.put("cutoutCenterX", centerX);
                o.put("cutoutTopPx", topPx);
                o.put("cutoutBottomPx", bottomPx);
                o.put("cutoutWidthPx", widthPx);
                o.put("cutoutHeightPx", heightPx);
            } catch (Throwable ignored) {
            }
            return o.toString();
        }
    }

    public static final class ActivityItem {
        public final String type;             // "run" | "study" | "sleep" | "detox"
        public final String label;
        public final String subtitle;
        public final int elapsedSec;
        public final int targetSec;           // 0 if open-ended
        public final boolean paused;
        public final int colorArgb;
        public final String metricPrimary;
        public final String metricSecondary;
        public final int steps;
        public final double distanceKm;
        public final int laps;
        public final String pace;
        public final int urgesSurfed;
        public final long receivedElapsedRealtimeMs;

        public ActivityItem(
                String type,
                String label,
                String subtitle,
                int elapsedSec,
                int targetSec,
                boolean paused,
                int colorArgb,
                String metricPrimary,
                String metricSecondary,
                int steps,
                double distanceKm,
                int laps,
                String pace,
                int urgesSurfed,
                long receivedElapsedRealtimeMs
        ) {
            this.type = type;
            this.label = label;
            this.subtitle = subtitle;
            this.elapsedSec = Math.max(0, elapsedSec);
            this.targetSec = Math.max(0, targetSec);
            this.paused = paused;
            this.colorArgb = colorArgb;
            this.metricPrimary = metricPrimary == null ? "" : metricPrimary;
            this.metricSecondary = metricSecondary == null ? "" : metricSecondary;
            this.steps = Math.max(0, steps);
            this.distanceKm = Math.max(0.0, distanceKm);
            this.laps = Math.max(0, laps);
            this.pace = pace == null ? "" : pace;
            this.urgesSurfed = Math.max(0, urgesSurfed);
            this.receivedElapsedRealtimeMs = receivedElapsedRealtimeMs;
        }

        public int liveElapsedSec(long nowMs) {
            if (paused) return elapsedSec;
            long deltaSec = Math.max(0L, (nowMs - receivedElapsedRealtimeMs) / 1000L);
            return elapsedSec + (int) deltaSec;
        }

        public int progressPermille(long nowMs) {
            int cur = liveElapsedSec(nowMs);
            if (targetSec <= 0) {
                return Math.min(980, (int) ((cur % 1800) * 1000L / 1800L));
            }
            return Math.max(0, Math.min(1000, (int) (cur * 1000L / targetSec)));
        }

        public String formattedTimer(long nowMs) {
            int cur = liveElapsedSec(nowMs);
            int displaySec = targetSec > 0 ? Math.max(0, targetSec - cur) : cur;
            return formatSeconds(displaySec);
        }

        public String shortChipText(long nowMs) {
            if ("run".equals(type) && distanceKm >= 0.05) {
                return String.format(Locale.US, "%.1fkm", distanceKm);
            }
            int cur = liveElapsedSec(nowMs);
            int displaySec = targetSec > 0 ? Math.max(0, targetSec - cur) : cur;
            if (displaySec >= 3600) {
                return String.format(Locale.US, "%dh%02d", displaySec / 3600, (displaySec % 3600) / 60);
            }
            return String.format(Locale.US, "%d:%02d", displaySec / 60, displaySec % 60);
        }

        public String richSubtitle(long nowMs) {
            if ("run".equals(type)) {
                StringBuilder sb = new StringBuilder();
                if (distanceKm > 0.0) sb.append(String.format(Locale.US, "%.2f km", distanceKm));
                if (!pace.isEmpty()) {
                    if (sb.length() > 0) sb.append(" · ");
                    sb.append(pace);
                }
                if (steps > 0) {
                    if (sb.length() > 0) sb.append(" · ");
                    sb.append(steps).append(" steps");
                }
                if (laps > 0) {
                    if (sb.length() > 0) sb.append(" · ");
                    sb.append("Lap ").append(laps);
                }
                if (sb.length() > 0) return sb.toString();
            }
            if ("detox".equals(type) && urgesSurfed > 0) {
                return subtitle.isEmpty()
                        ? urgesSurfed + " urges surfed"
                        : subtitle + " · " + urgesSurfed + " surfed";
            }
            if (!subtitle.isEmpty()) return subtitle;
            if (!metricSecondary.isEmpty()) return metricSecondary;
            return paused ? "Paused" : "Active";
        }

        public ActivityItem withPaused(boolean newPaused, long nowMs) {
            return new ActivityItem(type, label, subtitle, liveElapsedSec(nowMs), targetSec, newPaused,
                    colorArgb, metricPrimary, metricSecondary, steps, distanceKm, laps, pace, urgesSurfed, nowMs);
        }

        public ActivityItem withAddedSeconds(int addSec, long nowMs) {
            int nextTarget = targetSec > 0 ? targetSec + addSec : 0;
            return new ActivityItem(type, label, subtitle, liveElapsedSec(nowMs), nextTarget, paused,
                    colorArgb, metricPrimary, metricSecondary, steps, distanceKm, laps, pace, urgesSurfed, nowMs);
        }

        public ActivityItem withLap(long nowMs) {
            return new ActivityItem(type, label, subtitle, liveElapsedSec(nowMs), targetSec, paused,
                    colorArgb, metricPrimary, metricSecondary, steps, distanceKm, laps + 1, pace, urgesSurfed, nowMs);
        }

        public ActivityItem withSteps(int newSteps, double newKm, long nowMs) {
            return new ActivityItem(type, label, subtitle, liveElapsedSec(nowMs), targetSec, paused,
                    colorArgb, metricPrimary, metricSecondary, newSteps, newKm, laps, pace, urgesSurfed, nowMs);
        }

        public JSONObject toJsonObject(long nowMs) {
            JSONObject o = new JSONObject();
            try {
                int liveElapsed = liveElapsedSec(nowMs);
                o.put("type", type);
                o.put("label", label);
                o.put("subtitle", subtitle);
                o.put("status", paused ? "paused" : "running");
                o.put("elapsedSec", liveElapsed);
                o.put("targetSec", targetSec);
                o.put("remainingSec", targetSec > 0 ? Math.max(0, targetSec - liveElapsed) : JSONObject.NULL);
                o.put("progress", progressPermille(nowMs) / 1000.0);
                o.put("metricPrimary", shortChipText(nowMs));
                o.put("metricSecondary", metricSecondary);
                o.put("colorHex", String.format(Locale.US, "#%06X", 0xFFFFFF & colorArgb));
                o.put("laps", laps);
                o.put("distanceKm", distanceKm);
                o.put("steps", steps);
                o.put("pace", pace);
                o.put("urgesSurfed", urgesSurfed);
            } catch (Throwable ignored) {
            }
            return o;
        }
    }

    public final String primary;
    public final String theme;
    public final boolean overlayEnabled;
    public final String ambient;
    public final List<ActivityItem> activities;

    public IslandState(String primary, String theme, boolean overlayEnabled, String ambient, List<ActivityItem> activities) {
        this.primary = primary == null ? "" : primary;
        this.theme = "evening".equals(theme) ? "evening" : "day";
        this.overlayEnabled = overlayEnabled;
        this.ambient = ambient == null ? "none" : ambient;
        this.activities = Collections.unmodifiableList(new ArrayList<>(activities));
    }

    public static IslandState empty() {
        return new IslandState("", "day", false, "none", Collections.emptyList());
    }

    public static IslandState createStudyDetoxDual() {
        long now = SystemClock.elapsedRealtime();
        List<ActivityItem> items = new ArrayList<>();
        items.add(new ActivityItem("study", "Deep Study", "Deep focus · Phone away", 0, 1500, false,
                COLOR_MIND, "25:00", "Phone away", 0, 0.0, 0, "", 0, now));
        items.add(new ActivityItem("detox", "Phone-Free", "Distracting apps muted", 0, 1500, false,
                COLOR_DETOX, "25:00", "Shield on", 0, 0.0, 0, "", 0, now));
        return new IslandState("study", "day", true, "none", items);
    }

    public static IslandState createQuickSingle(String type) {
        long now = SystemClock.elapsedRealtime();
        String norm = normalizeType(type);
        int target = "run".equals(norm) ? 0 : ("sleep".equals(norm) ? 1800 : ("detox".equals(norm) ? 900 : 1500));
        String sub = "run".equals(norm) ? "Live pace & steps"
                : ("sleep".equals(norm) ? "4-4-6 Breathing rest"
                : ("detox".equals(norm) ? "Stay off feeds" : "Deep focus session"));
        List<ActivityItem> items = new ArrayList<>();
        items.add(new ActivityItem(norm, defaultTitle(norm), sub, 0, target, false,
                pillarColor(norm), formatSeconds(target), sub, 0, 0.0, 0, "", 0, now));
        return new IslandState(norm, "day", true, "none", items);
    }

    public boolean isEmpty() {
        return activities.isEmpty();
    }

    public ActivityItem getPrimary() {
        if (activities.isEmpty()) return null;
        for (ActivityItem item : activities) {
            if (item.type.equals(primary)) return item;
        }
        return activities.get(0);
    }

    public ActivityItem getSecondary() {
        if (activities.size() < 2) return null;
        ActivityItem p = getPrimary();
        for (ActivityItem item : activities) {
            if (item != p) return item;
        }
        return null;
    }

    public boolean hasActiveRun() {
        ActivityItem r = getRunActivity();
        return r != null && !r.paused;
    }

    public boolean hasAnyRun() {
        return getRunActivity() != null;
    }

    public boolean hasDetoxProtectionActive() {
        for (ActivityItem item : activities) {
            if (!item.paused && ("detox".equals(item.type) || "study".equals(item.type))) {
                return true;
            }
        }
        return false;
    }

    public ActivityItem getRunActivity() {
        for (ActivityItem item : activities) {
            if ("run".equals(item.type)) return item;
        }
        return null;
    }

    public String toJson() {
        long now = SystemClock.elapsedRealtime();
        JSONObject obj = new JSONObject();
        try {
            obj.put("updatedAt", System.currentTimeMillis());
            obj.put("primary", primary.isEmpty() ? JSONObject.NULL : primary);
            obj.put("activeCount", activities.size());
            obj.put("theme", theme);
            obj.put("overlayEnabled", overlayEnabled);
            obj.put("ambient", ambient);
            JSONArray arr = new JSONArray();
            for (ActivityItem item : activities) {
                arr.put(item.toJsonObject(now));
            }
            obj.put("activities", arr);
        } catch (Throwable ignored) {
        }
        return obj.toString();
    }

    public static IslandState fromJson(String json) {
        if (json == null || json.trim().isEmpty()) return empty();
        long now = SystemClock.elapsedRealtime();
        try {
            JSONObject obj = new JSONObject(json);
            String primary = obj.optString("primary", "");
            if ("null".equals(primary)) primary = "";
            String theme = obj.optString("theme", "day");
            boolean overlayEnabled = obj.optBoolean("overlayEnabled", false);
            String ambient = obj.optString("ambient", "none");

            List<ActivityItem> list = new ArrayList<>();
            JSONArray arr = obj.optJSONArray("activities");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject a = arr.optJSONObject(i);
                    if (a == null) continue;
                    String type = normalizeType(a.optString("type", "study"));
                    String label = a.optString("label", defaultTitle(type));
                    String subtitle = a.optString("subtitle", "");
                    int elapsed = a.optInt("elapsedSec", 0);
                    int target = a.optInt("targetSec", 0);
                    String status = a.optString("status", "running");
                    boolean paused = "paused".equalsIgnoreCase(status) || a.optBoolean("paused", false);
                    int color = parseColor(a.optString("colorHex", ""), type);
                    String metricPrimary = a.optString("metricPrimary", "");
                    String metricSecondary = a.optString("metricSecondary", "");
                    int steps = a.optInt("steps", 0);
                    double km = a.optDouble("distanceKm", 0.0);
                    if (Double.isNaN(km) || Double.isInfinite(km)) km = 0.0;
                    int laps = a.optInt("laps", 0);
                    String pace = a.optString("pace", "");
                    int urgesSurfed = a.optInt("urgesSurfed", 0);
                    list.add(new ActivityItem(
                            type, label, subtitle, elapsed, target, paused, color,
                            metricPrimary, metricSecondary, steps, km, laps, pace, urgesSurfed, now
                    ));
                }
            }
            return new IslandState(primary, theme, overlayEnabled, ambient, list);
        } catch (Throwable e) {
            return empty();
        }
    }

    public static String normalizeType(String raw) {
        if (raw == null) return "study";
        String t = raw.trim().toLowerCase(Locale.US);
        if ("run".equals(t) || "move".equals(t) || "workout".equals(t)) return "run";
        if ("sleep".equals(t) || "rest".equals(t) || "breathe".equals(t)) return "sleep";
        if ("detox".equals(t) || "urge".equals(t) || "shield".equals(t)) return "detox";
        return "study";
    }

    public static String defaultTitle(String type) {
        switch (type) {
            case "run": return "Run";
            case "sleep": return "Wind-Down";
            case "detox": return "Phone-Free";
            default: return "Deep Study";
        }
    }

    public static int pillarColor(String type) {
        switch (normalizeType(type)) {
            case "run": return COLOR_MOVE;
            case "sleep": return COLOR_SLEEP;
            case "detox": return COLOR_DETOX;
            default: return COLOR_MIND;
        }
    }

    public static int parseColor(String hex, String type) {
        if (hex != null && hex.startsWith("#") && (hex.length() == 7 || hex.length() == 9)) {
            try {
                return Color.parseColor(hex);
            } catch (IllegalArgumentException ignored) {
            }
        }
        return pillarColor(type);
    }

    public static String formatSeconds(int sec) {
        int s = Math.max(0, sec);
        int h = s / 3600;
        int m = (s % 3600) / 60;
        int rem = s % 60;
        if (h > 0) {
            return String.format(Locale.US, "%d:%02d:%02d", h, m, rem);
        }
        return String.format(Locale.US, "%02d:%02d", m, rem);
    }

    private static float clamp(float val, float min, float max) {
        if (Float.isNaN(val) || Float.isInfinite(val)) return min;
        return Math.max(min, Math.min(max, val));
    }
}
