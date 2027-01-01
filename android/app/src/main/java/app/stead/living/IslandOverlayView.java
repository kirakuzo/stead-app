package app.stead.living;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Build;
import android.os.SystemClock;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * OriginOS 6 / Vivo T3 5G Camera Punch-Hole Atomic Island Overlay.
 *
 * - Wraps around the center camera punch-hole with a dedicated clear gap (`cameraGapDp`)
 *   so text and progress indicators never overlap the physical front lens.
 * - Supports Idle Home-Screen Pill (live clock + quick-launcher card), Single Active Pill,
 *   Dual Split Capsule (detached secondary bubble), 5s Calibration Alignment Guide, and
 *   calm Brainrot Nudge banner with 1-tap "Back to Stead".
 */
public final class IslandOverlayView extends View {

    public interface Callback {
        void onControlAction(String type, String action);
        void onQuickStart(String type);
        void onCyclePrimary();
        void onHorizontalDrag(float deltaRawX);
        void onExpandChanged(boolean expanded);
        void onBackToStead();
        void onDismissNudge();
    }

    private static final int OBSIDIAN_BG = 0xFA0E1211;
    private static final int SPECULAR_HAIRLINE = 0x703A4642;
    private static final int CARD_SURFACE_BTN = 0xFF1A2220;
    private static final int INK_LIGHT = 0xFFF4F2EC;
    private static final int INK_MUTED = 0xFF9BA7A3;
    private static final int TRACK_BG = 0xFF28322F;
    private static final int SHADOW_COLOR = 0x66000000;
    private static final int GUIDE_AMBER = 0xFFE5B454;

    private final float dp;
    private final float touchSlop;
    private final Callback callback;
    private final SimpleDateFormat clockFmt = new SimpleDateFormat("HH:mm", Locale.US);

    private IslandState state = IslandState.empty();
    private IslandState.IslandConfig config = IslandState.IslandConfig.defaults();
    private boolean expanded = false;
    private boolean alignmentGuide = false;
    private String nudgeLabel = null;
    private int pulsePhase = 0;

    private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint accentPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ringPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint guidePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint titlePaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint subPaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint monoPaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint btnPaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);

    private final RectF mainRect = new RectF();
    private final RectF bubbleRect = new RectF();
    private final RectF arcRect = new RectF();
    private final RectF progressRect = new RectF();
    private final RectF btnPauseRect = new RectF();
    private final RectF btnSecondaryRect = new RectF();
    private final RectF btnFinishRect = new RectF();
    private final RectF btnOpenRect = new RectF();
    private final RectF closeRect = new RectF();
    private final RectF swapChipRect = new RectF();
    private final RectF[] quickRects = new RectF[]{new RectF(), new RectF(), new RectF(), new RectF(), new RectF()};

    private float downX = 0f;
    private float lastRawX = 0f;
    private boolean dragging = false;

    public IslandOverlayView(Context context, Callback callback) {
        super(context);
        this.callback = callback;
        this.dp = getResources().getDisplayMetrics().density;
        this.touchSlop = ViewConfiguration.get(context).getScaledTouchSlop();

        bgPaint.setStyle(Paint.Style.FILL);
        strokePaint.setStyle(Paint.Style.STROKE);
        strokePaint.setStrokeWidth(Math.max(1f, 1f * dp));
        strokePaint.setColor(SPECULAR_HAIRLINE);

        accentPaint.setStyle(Paint.Style.FILL);
        trackPaint.setStyle(Paint.Style.FILL);
        trackPaint.setColor(TRACK_BG);

        guidePaint.setStyle(Paint.Style.STROKE);
        guidePaint.setStrokeWidth(1.5f * dp);
        guidePaint.setColor(GUIDE_AMBER);
        guidePaint.setPathEffect(new DashPathEffect(new float[]{6f * dp, 4f * dp}, 0f));

        titlePaint.setColor(INK_LIGHT);
        titlePaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));

        subPaint.setColor(INK_MUTED);
        subPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL));

        monoPaint.setColor(INK_LIGHT);
        monoPaint.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            monoPaint.setFontFeatureSettings("tnum");
        }

        btnPaint.setColor(INK_LIGHT);
        btnPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        btnPaint.setTextAlign(Paint.Align.CENTER);

        setLayerType(LAYER_TYPE_SOFTWARE, null);
        setContentDescription("Stead Atomic Island");
    }

    public void setState(IslandState newState) {
        this.state = newState == null ? IslandState.empty() : newState;
        if (this.state.isEmpty() && !config.idlePillEnabled && expanded && nudgeLabel == null) {
            expanded = false;
            if (callback != null) callback.onExpandChanged(false);
        }
        requestLayout();
        invalidate();
    }

    public void setConfig(IslandState.IslandConfig newConfig) {
        this.config = newConfig == null ? IslandState.IslandConfig.defaults() : newConfig;
        requestLayout();
        invalidate();
    }

    public void setAlignmentGuide(boolean active) {
        this.alignmentGuide = active;
        if (active && expanded) {
            expanded = false;
            if (callback != null) callback.onExpandChanged(false);
        }
        requestLayout();
        invalidate();
    }

    public void setBrainrotNudge(String appLabel) {
        this.nudgeLabel = (appLabel == null || appLabel.isEmpty()) ? null : appLabel;
        if (this.nudgeLabel != null && !expanded) {
            expanded = true;
            if (callback != null) callback.onExpandChanged(true);
        }
        requestLayout();
        invalidate();
    }

    public boolean isExpanded() {
        return expanded;
    }

    public void setExpanded(boolean exp) {
        if (this.expanded == exp) return;
        this.expanded = exp;
        if (!exp) nudgeLabel = null;
        if (callback != null) callback.onExpandChanged(exp);
        requestLayout();
        invalidate();
    }

    public void tick() {
        pulsePhase = (pulsePhase + 1) % 6;
        invalidate();
    }

    public int compactPillHeightPx() {
        return Math.round(38f * dp);
    }

    public int desiredWidthPx() {
        int screenW = getResources().getDisplayMetrics().widthPixels;
        if (expanded) {
            return Math.min(screenW - Math.round(24 * dp), Math.round(344 * dp));
        }
        boolean dual = state.getSecondary() != null;
        boolean idle = state.isEmpty();
        float gap = config.cameraGapDp;
        float base = idle ? (122f + gap) : (178f + gap);
        float scaled = base * config.widthScale;
        if (dual) scaled += 48f; // detached circular secondary bubble
        if (alignmentGuide) scaled = Math.max(scaled, 220f + gap);
        return Math.min(screenW - Math.round(12 * dp), Math.round(scaled * dp));
    }

    public int desiredHeightPx() {
        if (expanded) {
            if (nudgeLabel != null) return Math.round(142f * dp);
            if (state.isEmpty()) return Math.round(138f * dp);
            boolean dual = state.getSecondary() != null;
            return Math.round((dual ? 212f : 180f) * dp);
        }
        return Math.round((alignmentGuide ? 62f : 48f) * dp);
    }

    @Override
    protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
        setMeasuredDimension(desiredWidthPx(), desiredHeightPx());
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        long now = SystemClock.elapsedRealtime();

        if (expanded) {
            if (nudgeLabel != null) {
                drawNudgeCard(canvas);
            } else if (state.isEmpty()) {
                drawIdleLauncherCard(canvas);
            } else {
                drawExpandedCard(canvas, state.getPrimary(), state.getSecondary(), now);
            }
            return;
        }

        drawCompactPunchHolePill(canvas, state.getPrimary(), state.getSecondary(), now);
        if (alignmentGuide) {
            drawAlignmentOverlay(canvas);
        }
    }

    private void drawCompactPunchHolePill(Canvas canvas, IslandState.ActivityItem primary, IslandState.ActivityItem secondary, long now) {
        float h = 36f * dp;
        float top = (alignmentGuide ? 8f : 6f) * dp;
        float pad = 6f * dp;
        float gapBetweenBubble = 8f * dp;
        float bubbleSize = h;
        float pillRight = secondary != null ? getWidth() - pad - bubbleSize - gapBetweenBubble : getWidth() - pad;

        mainRect.set(pad, top, pillRight, top + h);
        float radius = h / 2f;

        bgPaint.setColor(OBSIDIAN_BG);
        bgPaint.setShadowLayer(7f * dp, 0f, 2.5f * dp, SHADOW_COLOR);
        canvas.drawRoundRect(mainRect, radius, radius, bgPaint);
        bgPaint.clearShadowLayer();
        canvas.drawRoundRect(mainRect, radius, radius, strokePaint);

        // Reserved empty center zone for the physical front camera punch-hole
        float pillCenterX = mainRect.centerX();
        float cy = mainRect.centerY();
        float halfHole = Math.max(0f, (config.cameraGapDp * dp) / 2f);
        float leftWingEnd = pillCenterX - halfHole - 4f * dp;
        float rightWingStart = pillCenterX + halfHole + 4f * dp;

        if (primary == null) {
            // Calm Idle Home-Screen Pill: [eucalyptus dot + "Stead"]  [ HOLE ]  [HH:mm]
            float orbX = mainRect.left + 15f * dp;
            accentPaint.setColor(IslandState.COLOR_MIND);
            canvas.drawCircle(orbX, cy, 4.5f * dp, accentPaint);

            titlePaint.setTextSize(11.5f * dp);
            float lblAvail = Math.max(0f, leftWingEnd - (orbX + 10f * dp));
            if (lblAvail > 24f * dp) {
                String lbl = TextUtils.ellipsize("Stead", titlePaint, lblAvail, TextUtils.TruncateAt.END).toString();
                Paint.FontMetrics tfm = titlePaint.getFontMetrics();
                canvas.drawText(lbl, orbX + 10f * dp, cy - (tfm.ascent + tfm.descent) / 2f, titlePaint);
            }

            monoPaint.setTextSize(11.5f * dp);
            String clock = clockFmt.format(new Date());
            float cw = monoPaint.measureText(clock);
            float cx = Math.max(rightWingStart, mainRect.right - 13f * dp - cw);
            Paint.FontMetrics mfm = monoPaint.getFontMetrics();
            canvas.drawText(clock, cx, cy - (mfm.ascent + mfm.descent) / 2f, monoPaint);
            bubbleRect.setEmpty();
            return;
        }

        // Active session: LEFT wing = pulsing pillar orb + truncated label; RIGHT wing = tabular chip timer
        float orbX = mainRect.left + 16f * dp;
        float orbR = primary.paused ? 4.8f * dp : (4.8f + (pulsePhase % 2 == 0 ? 0.9f : 0f)) * dp;
        accentPaint.setColor(Color.argb(72, Color.red(primary.colorArgb), Color.green(primary.colorArgb), Color.blue(primary.colorArgb)));
        canvas.drawCircle(orbX, cy, orbR + 2.8f * dp, accentPaint);
        accentPaint.setColor(primary.colorArgb);
        canvas.drawCircle(orbX, cy, orbR, accentPaint);

        titlePaint.setTextSize(11.5f * dp);
        float labelX = orbX + 11f * dp;
        float labelAvail = Math.max(0f, leftWingEnd - labelX);
        if (labelAvail > 18f * dp) {
            String label = TextUtils.ellipsize(primary.label, titlePaint, labelAvail, TextUtils.TruncateAt.END).toString();
            Paint.FontMetrics tfm = titlePaint.getFontMetrics();
            canvas.drawText(label, labelX, cy - (tfm.ascent + tfm.descent) / 2f, titlePaint);
        }

        monoPaint.setTextSize(11.5f * dp);
        String chip = primary.shortChipText(now);
        float chipW = monoPaint.measureText(chip);
        float chipX = Math.max(rightWingStart, mainRect.right - 13f * dp - chipW);
        Paint.FontMetrics mfm = monoPaint.getFontMetrics();
        canvas.drawText(chip, chipX, cy - (mfm.ascent + mfm.descent) / 2f, monoPaint);

        // Subtle progress bar strictly on the outer right wing bottom edge (never under lens!)
        float prog = primary.progressPermille(now) / 1000f;
        float barStart = Math.max(rightWingStart, mainRect.right - 54f * dp);
        float barEnd = mainRect.right - 14f * dp;
        if (barEnd > barStart + 10f * dp) {
            float barY = mainRect.bottom - 4.2f * dp;
            trackPaint.setColor(0x44FFFFFF);
            progressRect.set(barStart, barY, barEnd, barY + 2f * dp);
            canvas.drawRoundRect(progressRect, dp, dp, trackPaint);
            accentPaint.setColor(primary.colorArgb);
            progressRect.right = barStart + Math.max(3f * dp, (barEnd - barStart) * prog);
            canvas.drawRoundRect(progressRect, dp, dp, accentPaint);
        }

        // OriginOS 6 detached secondary circular bubble
        if (secondary != null) {
            float bLeft = pillRight + gapBetweenBubble;
            bubbleRect.set(bLeft, top, bLeft + bubbleSize, top + bubbleSize);
            bgPaint.setColor(OBSIDIAN_BG);
            bgPaint.setShadowLayer(7f * dp, 0f, 2.5f * dp, SHADOW_COLOR);
            canvas.drawOval(bubbleRect, bgPaint);
            bgPaint.clearShadowLayer();
            canvas.drawOval(bubbleRect, strokePaint);

            ringPaint.setStyle(Paint.Style.STROKE);
            ringPaint.setStrokeWidth(2.4f * dp);
            ringPaint.setStrokeCap(Paint.Cap.BUTT);
            ringPaint.setColor(TRACK_BG);
            float inset = 6.5f * dp;
            arcRect.set(bubbleRect.left + inset, bubbleRect.top + inset, bubbleRect.right - inset, bubbleRect.bottom - inset);
            canvas.drawArc(arcRect, 0, 360, false, ringPaint);
            ringPaint.setColor(secondary.colorArgb);
            ringPaint.setStrokeCap(Paint.Cap.ROUND);
            float sweep = Math.max(25f, secondary.progressPermille(now) * 0.36f);
            canvas.drawArc(arcRect, -90, sweep, false, ringPaint);

            accentPaint.setColor(secondary.colorArgb);
            canvas.drawCircle(bubbleRect.centerX(), bubbleRect.centerY(), 4f * dp, accentPaint);
        } else {
            bubbleRect.setEmpty();
        }
    }

    private void drawAlignmentOverlay(Canvas canvas) {
        float cx = mainRect.centerX();
        float cy = mainRect.centerY();
        float halfHole = Math.max(10f * dp, (config.cameraGapDp * dp) / 2f);

        // Camera hole circle outline + dashed vertical center axis
        canvas.drawCircle(cx, cy, Math.min(14f * dp, halfHole), guidePaint);
        canvas.drawLine(cx, 0f, cx, getHeight(), guidePaint);
        canvas.drawLine(mainRect.left, cy, mainRect.right, cy, guidePaint);

        // Dimension label below pill
        subPaint.setTextSize(10.5f * dp);
        subPaint.setColor(GUIDE_AMBER);
        subPaint.setTextAlign(Paint.Align.CENTER);
        String readout = String.format(Locale.US, "ALIGN  y:%+.0fdp · gap:%.0fdp · %.2fx",
                config.yOffsetDp, config.cameraGapDp, config.widthScale);
        canvas.drawText(readout, cx, mainRect.bottom + 14f * dp, subPaint);
        subPaint.setTextAlign(Paint.Align.LEFT);
        subPaint.setColor(INK_MUTED);
    }

    private void drawIdleLauncherCard(Canvas canvas) {
        float pad = 8f * dp;
        mainRect.set(pad, pad, getWidth() - pad, getHeight() - pad);
        bgPaint.setColor(OBSIDIAN_BG);
        bgPaint.setShadowLayer(12f * dp, 0f, 5f * dp, SHADOW_COLOR);
        canvas.drawRoundRect(mainRect, 26f * dp, 26f * dp, bgPaint);
        bgPaint.clearShadowLayer();
        canvas.drawRoundRect(mainRect, 26f * dp, 26f * dp, strokePaint);

        float left = mainRect.left + 16f * dp;
        float right = mainRect.right - 16f * dp;
        float top = mainRect.top + 14f * dp;

        accentPaint.setColor(IslandState.COLOR_MIND);
        canvas.drawCircle(left + 6f * dp, top + 9f * dp, 5f * dp, accentPaint);
        titlePaint.setTextSize(13.5f * dp);
        canvas.drawText("Stead · Quick Start", left + 18f * dp, top + 13.5f * dp, titlePaint);

        closeRect.set(right - 28f * dp, top - 3f * dp, right + 2f * dp, top + 23f * dp);
        bgPaint.setColor(CARD_SURFACE_BTN);
        canvas.drawRoundRect(closeRect, 12f * dp, 12f * dp, bgPaint);
        btnPaint.setTextSize(15f * dp);
        btnPaint.setColor(INK_MUTED);
        canvas.drawText("–", closeRect.centerX(), closeRect.centerY() + 5f * dp, btnPaint);

        float btnY = top + 38f * dp;
        float btnH = 48f * dp;
        float gap = 6f * dp;
        float btnW = (right - left - gap * 4f) / 5f;
        String[] labels = {"Study", "Run", "Detox", "Sleep", "Open"};
        int[] fills = {IslandState.COLOR_MIND, 0xFFA14222, IslandState.COLOR_DETOX, IslandState.COLOR_SLEEP, CARD_SURFACE_BTN};

        for (int i = 0; i < 5; i++) {
            float bx = left + i * (btnW + gap);
            quickRects[i].set(bx, btnY, bx + btnW, btnY + btnH);
            drawButton(canvas, quickRects[i], labels[i], fills[i], INK_LIGHT);
        }
    }

    private void drawNudgeCard(Canvas canvas) {
        float pad = 8f * dp;
        mainRect.set(pad, pad, getWidth() - pad, getHeight() - pad);
        bgPaint.setColor(OBSIDIAN_BG);
        bgPaint.setShadowLayer(12f * dp, 0f, 5f * dp, SHADOW_COLOR);
        canvas.drawRoundRect(mainRect, 26f * dp, 26f * dp, bgPaint);
        bgPaint.clearShadowLayer();
        strokePaint.setColor(IslandState.COLOR_WARM);
        canvas.drawRoundRect(mainRect, 26f * dp, 26f * dp, strokePaint);
        strokePaint.setColor(SPECULAR_HAIRLINE);

        float left = mainRect.left + 18f * dp;
        float right = mainRect.right - 18f * dp;
        float top = mainRect.top + 16f * dp;

        accentPaint.setColor(IslandState.COLOR_WARM);
        canvas.drawCircle(left + 6f * dp, top + 9f * dp, 5.5f * dp, accentPaint);
        titlePaint.setTextSize(14f * dp);
        canvas.drawText("Pause " + nudgeLabel + "?", left + 18f * dp, top + 14f * dp, titlePaint);

        subPaint.setTextSize(12f * dp);
        canvas.drawText("Your Phone-Free focus session is still live.", left, top + 36f * dp, subPaint);

        float btnY = top + 52f * dp;
        float btnH = 44f * dp;
        float gap = 8f * dp;
        float backW = (right - left - gap) * 0.64f;
        btnOpenRect.set(left, btnY, left + backW, btnY + btnH);
        btnFinishRect.set(btnOpenRect.right + gap, btnY, right, btnY + btnH);
        drawButton(canvas, btnOpenRect, "Back to Stead", IslandState.COLOR_MIND, INK_LIGHT);
        drawButton(canvas, btnFinishRect, "Dismiss", CARD_SURFACE_BTN, INK_MUTED);
    }

    private void drawExpandedCard(Canvas canvas, IslandState.ActivityItem primary, IslandState.ActivityItem secondary, long now) {
        float pad = 8f * dp;
        mainRect.set(pad, pad, getWidth() - pad, getHeight() - pad);
        float radius = 26f * dp;

        bgPaint.setColor(OBSIDIAN_BG);
        bgPaint.setShadowLayer(12f * dp, 0f, 5f * dp, SHADOW_COLOR);
        canvas.drawRoundRect(mainRect, radius, radius, bgPaint);
        bgPaint.clearShadowLayer();
        canvas.drawRoundRect(mainRect, radius, radius, strokePaint);

        float left = mainRect.left + 18f * dp;
        float right = mainRect.right - 18f * dp;
        float top = mainRect.top + 16f * dp;

        accentPaint.setColor(primary.colorArgb);
        canvas.drawCircle(left + 6f * dp, top + 10f * dp, 5.5f * dp, accentPaint);

        titlePaint.setTextSize(14f * dp);
        String header = TextUtils.ellipsize(primary.label, titlePaint, (right - left) - 110f * dp, TextUtils.TruncateAt.END).toString();
        canvas.drawText(header, left + 18f * dp, top + 14.5f * dp, titlePaint);

        closeRect.set(right - 28f * dp, top - 2f * dp, right + 2f * dp, top + 24f * dp);
        bgPaint.setColor(CARD_SURFACE_BTN);
        canvas.drawRoundRect(closeRect, 12f * dp, 12f * dp, bgPaint);
        btnPaint.setTextSize(15f * dp);
        btnPaint.setColor(INK_MUTED);
        canvas.drawText("–", closeRect.centerX(), closeRect.centerY() + 5f * dp, btnPaint);

        float timerY = top + 52f * dp;
        monoPaint.setTextSize(28f * dp);
        canvas.drawText(primary.formattedTimer(now), left, timerY, monoPaint);

        subPaint.setTextSize(12f * dp);
        String sub = TextUtils.ellipsize(primary.richSubtitle(now), subPaint, right - left, TextUtils.TruncateAt.END).toString();
        canvas.drawText(sub, left, timerY + 18f * dp, subPaint);

        float barY = timerY + 28f * dp;
        float barH = 6f * dp;
        progressRect.set(left, barY, right, barY + barH);
        trackPaint.setColor(TRACK_BG);
        canvas.drawRoundRect(progressRect, barH / 2f, barH / 2f, trackPaint);
        accentPaint.setColor(primary.colorArgb);
        float fill = Math.max(0.03f, primary.progressPermille(now) / 1000f);
        progressRect.right = left + (right - left) * fill;
        canvas.drawRoundRect(progressRect, barH / 2f, barH / 2f, accentPaint);

        float nextY = barY + 16f * dp;

        if (secondary != null) {
            swapChipRect.set(left, nextY, right, nextY + 26f * dp);
            bgPaint.setColor(0xFF151C1A);
            canvas.drawRoundRect(swapChipRect, 13f * dp, 13f * dp, bgPaint);
            accentPaint.setColor(secondary.colorArgb);
            canvas.drawCircle(swapChipRect.left + 12f * dp, swapChipRect.centerY(), 4f * dp, accentPaint);
            subPaint.setTextSize(11f * dp);
            subPaint.setColor(INK_LIGHT);
            String swapLabel = "Also active: " + secondary.label + " (" + secondary.shortChipText(now) + ")  ⇄";
            canvas.drawText(TextUtils.ellipsize(swapLabel, subPaint, swapChipRect.width() - 34f * dp, TextUtils.TruncateAt.END).toString(),
                    swapChipRect.left + 22f * dp, swapChipRect.centerY() + 4f * dp, subPaint);
            subPaint.setColor(INK_MUTED);
            nextY += 32f * dp;
        } else {
            swapChipRect.setEmpty();
        }

        // Action row: WCAG AA fills (>= 5.34:1) & 44dp touch height
        float btnGap = 6f * dp;
        float totalW = right - left;
        float btnH = 44f * dp;
        boolean hasMidBtn = "run".equals(primary.type) || primary.targetSec > 0;
        int btnCount = hasMidBtn ? 4 : 3;
        float btnW = (totalW - btnGap * (btnCount - 1)) / btnCount;

        int pauseFill = "run".equals(primary.type) ? 0xFFA14222 : primary.colorArgb;
        btnPauseRect.set(left, nextY, left + btnW, nextY + btnH);
        float cursor = btnPauseRect.right + btnGap;
        if (hasMidBtn) {
            btnSecondaryRect.set(cursor, nextY, cursor + btnW, nextY + btnH);
            cursor = btnSecondaryRect.right + btnGap;
        } else {
            btnSecondaryRect.setEmpty();
        }
        btnFinishRect.set(cursor, nextY, cursor + btnW, nextY + btnH);
        btnOpenRect.set(btnFinishRect.right + btnGap, nextY, right, nextY + btnH);

        drawButton(canvas, btnPauseRect, primary.paused ? "Resume" : "Pause", pauseFill, INK_LIGHT);
        if (hasMidBtn) {
            drawButton(canvas, btnSecondaryRect, "run".equals(primary.type) ? "Lap" : "+5m", CARD_SURFACE_BTN, INK_LIGHT);
        }
        drawButton(canvas, btnFinishRect, "Finish", CARD_SURFACE_BTN, 0xFFE6B1A0);
        drawButton(canvas, btnOpenRect, "Open", CARD_SURFACE_BTN, INK_LIGHT);
    }

    private void drawButton(Canvas canvas, RectF rect, String text, int fillColor, int textColor) {
        bgPaint.setColor(fillColor);
        canvas.drawRoundRect(rect, 11f * dp, 11f * dp, bgPaint);
        btnPaint.setColor(textColor);
        btnPaint.setTextSize(11.5f * dp);
        Paint.FontMetrics fm = btnPaint.getFontMetrics();
        canvas.drawText(text, rect.centerX(), rect.centerY() - (fm.ascent + fm.descent) / 2f, btnPaint);
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                downX = event.getX();
                lastRawX = event.getRawX();
                dragging = false;
                return true;

            case MotionEvent.ACTION_MOVE: {
                float dx = event.getRawX() - lastRawX;
                if (!expanded && (dragging || Math.abs(event.getX() - downX) > touchSlop)) {
                    dragging = true;
                    lastRawX = event.getRawX();
                    if (callback != null) callback.onHorizontalDrag(dx);
                    return true;
                }
                return true;
            }

            case MotionEvent.ACTION_UP: {
                if (dragging) {
                    dragging = false;
                    return true;
                }
                handleTap(event.getX(), event.getY());
                performClick();
                return true;
            }

            case MotionEvent.ACTION_CANCEL:
                dragging = false;
                return true;
        }
        return super.onTouchEvent(event);
    }

    @Override
    public boolean performClick() {
        return super.performClick();
    }

    private void handleTap(float x, float y) {
        if (!expanded) {
            if (!bubbleRect.isEmpty() && bubbleRect.contains(x, y)) {
                if (callback != null) callback.onCyclePrimary();
                return;
            }
            if (mainRect.contains(x, y)) {
                setExpanded(true);
            }
            return;
        }

        if (nudgeLabel != null) {
            if (btnOpenRect.contains(x, y)) {
                nudgeLabel = null;
                setExpanded(false);
                if (callback != null) callback.onBackToStead();
                return;
            }
            nudgeLabel = null;
            setExpanded(false);
            if (callback != null) callback.onDismissNudge();
            return;
        }

        if (state.isEmpty()) {
            if (closeRect.contains(x, y)) {
                setExpanded(false);
                return;
            }
            String[] types = {"study", "run", "detox", "sleep", "open"};
            for (int i = 0; i < 5; i++) {
                if (quickRects[i].contains(x, y)) {
                    setExpanded(false);
                    if (callback != null) {
                        if ("open".equals(types[i])) {
                            callback.onControlAction("system", "open");
                        } else {
                            callback.onQuickStart(types[i]);
                        }
                    }
                    return;
                }
            }
            setExpanded(false);
            return;
        }

        IslandState.ActivityItem primary = state.getPrimary();
        if (primary == null) return;

        if (closeRect.contains(x, y)) {
            setExpanded(false);
            return;
        }
        if (!swapChipRect.isEmpty() && swapChipRect.contains(x, y)) {
            if (callback != null) callback.onCyclePrimary();
            return;
        }
        if (btnPauseRect.contains(x, y)) {
            if (callback != null) callback.onControlAction(primary.type, primary.paused ? "resume" : "pause");
            return;
        }
        if (!btnSecondaryRect.isEmpty() && btnSecondaryRect.contains(x, y)) {
            if (callback != null) callback.onControlAction(primary.type, "run".equals(primary.type) ? "lap" : "plus5m");
            return;
        }
        if (btnFinishRect.contains(x, y)) {
            if (callback != null) callback.onControlAction(primary.type, "finish");
            setExpanded(false);
            return;
        }
        if (btnOpenRect.contains(x, y)) {
            if (callback != null) callback.onControlAction(primary.type, "open");
            setExpanded(false);
            return;
        }
        setExpanded(false);
    }
}
