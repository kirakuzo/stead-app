package app.stead.living;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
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

/**
 * OriginOS 6-style Floating Atomic Island Overlay drawn cleanly via WindowManager.
 * - Obsidian glass capsule (#0E1211) with subtle inner specular hairline (#26302E)
 * - Compact single pill OR Dual Split Capsule (main pill + detached circular secondary bubble!)
 * - Horizontal drag along top safe area
 * - Tap to expand into an interactive Atomic Card (Pause/Resume, Lap / +5m, Finish, Open Stead)
 */
public final class IslandOverlayView extends View {

    public interface Callback {
        void onControlAction(String type, String action);
        void onCyclePrimary();
        void onHorizontalDrag(float deltaRawX);
        void onExpandChanged(boolean expanded);
    }

    private static final int OBSIDIAN_BG = 0xFA0E1211;
    private static final int SPECULAR_HAIRLINE = 0x663A4642;
    private static final int CARD_SURFACE_BTN = 0xFF1A2220;
    private static final int INK_LIGHT = 0xFFF4F2EC;
    private static final int INK_MUTED = 0xFF9BA7A3;
    private static final int TRACK_BG = 0xFF28322F;
    private static final int SHADOW_COLOR = 0x66000000;

    private final float dp;
    private final float touchSlop;
    private final Callback callback;

    private IslandState state = IslandState.empty();
    private boolean expanded = false;
    private int pulsePhase = 0;

    private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint accentPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ringPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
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

    private float downX = 0f;
    private float downY = 0f;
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

        setLayerType(LAYER_TYPE_SOFTWARE, null); // Crisp drop shadow on capsule
        setContentDescription("Stead Atomic Island");
    }

    public void setState(IslandState newState) {
        this.state = newState == null ? IslandState.empty() : newState;
        if (this.state.isEmpty() && expanded) {
            expanded = false;
            if (callback != null) callback.onExpandChanged(false);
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
        if (callback != null) callback.onExpandChanged(exp);
        requestLayout();
        invalidate();
    }

    public void tick() {
        pulsePhase = (pulsePhase + 1) % 6;
        invalidate();
    }

    public int desiredWidthPx() {
        if (expanded) {
            int screenW = getResources().getDisplayMetrics().widthPixels;
            return Math.min(screenW - Math.round(24 * dp), Math.round(332 * dp));
        }
        boolean dual = state.getSecondary() != null;
        return Math.round((dual ? 268f : 216f) * dp);
    }

    public int desiredHeightPx() {
        if (expanded) {
            boolean dual = state.getSecondary() != null;
            return Math.round((dual ? 212f : 180f) * dp);
        }
        return Math.round(52f * dp);
    }

    @Override
    protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
        setMeasuredDimension(desiredWidthPx(), desiredHeightPx());
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        IslandState.ActivityItem primary = state.getPrimary();
        if (primary == null) return;
        long now = SystemClock.elapsedRealtime();

        if (expanded) {
            drawExpandedCard(canvas, primary, state.getSecondary(), now);
        } else {
            drawCompactPill(canvas, primary, state.getSecondary(), now);
        }
    }

    private void drawCompactPill(Canvas canvas, IslandState.ActivityItem primary, IslandState.ActivityItem secondary, long now) {
        float pad = 6f * dp;
        float h = getHeight() - pad * 2f;
        float gap = 8f * dp;
        float bubbleSize = h;
        float pillRight = secondary != null ? getWidth() - pad - bubbleSize - gap : getWidth() - pad;

        mainRect.set(pad, pad, pillRight, pad + h);
        float radius = h / 2f;

        // Soft ambient drop shadow + obsidian capsule
        bgPaint.setColor(OBSIDIAN_BG);
        bgPaint.setShadowLayer(8f * dp, 0f, 3f * dp, SHADOW_COLOR);
        canvas.drawRoundRect(mainRect, radius, radius, bgPaint);
        bgPaint.clearShadowLayer();
        canvas.drawRoundRect(mainRect, radius, radius, strokePaint);

        // Live progress micro-bar along bottom inner edge
        float progress = primary.progressPermille(now) / 1000f;
        float barMargin = 18f * dp;
        float barY = mainRect.bottom - 4.5f * dp;
        float barW = Math.max(0f, mainRect.width() - barMargin * 2f);
        trackPaint.setColor(0x44FFFFFF);
        progressRect.set(mainRect.left + barMargin, barY, mainRect.left + barMargin + barW, barY + 2f * dp);
        canvas.drawRoundRect(progressRect, dp, dp, trackPaint);
        accentPaint.setColor(primary.colorArgb);
        progressRect.right = progressRect.left + Math.max(4f * dp, barW * progress);
        canvas.drawRoundRect(progressRect, dp, dp, accentPaint);

        // Pillar breathing orb dot
        float cx = mainRect.left + 19f * dp;
        float cy = mainRect.centerY() - 1f * dp;
        float orbR = primary.paused ? 5.5f * dp : (5.5f + (pulsePhase % 2 == 0 ? 1.1f : 0f)) * dp;
        accentPaint.setColor(Color.argb(72, Color.red(primary.colorArgb), Color.green(primary.colorArgb), Color.blue(primary.colorArgb)));
        canvas.drawCircle(cx, cy, orbR + 3.2f * dp, accentPaint);
        accentPaint.setColor(primary.colorArgb);
        canvas.drawCircle(cx, cy, orbR, accentPaint);

        // Tabular chip timer on right side of pill
        monoPaint.setTextSize(12.5f * dp);
        String chip = primary.shortChipText(now);
        float chipW = monoPaint.measureText(chip);
        float chipX = mainRect.right - 14f * dp - chipW;
        Paint.FontMetrics mfm = monoPaint.getFontMetrics();
        canvas.drawText(chip, chipX, cy - (mfm.ascent + mfm.descent) / 2f, monoPaint);

        // Truncated activity label
        titlePaint.setTextSize(12.5f * dp);
        float labelX = cx + 13f * dp;
        float labelAvail = Math.max(20f * dp, chipX - labelX - 8f * dp);
        String label = TextUtils.ellipsize(primary.label, titlePaint, labelAvail, TextUtils.TruncateAt.END).toString();
        Paint.FontMetrics tfm = titlePaint.getFontMetrics();
        canvas.drawText(label, labelX, cy - (tfm.ascent + tfm.descent) / 2f, titlePaint);

        // OriginOS 6 Dual Split Capsule detached bubble
        if (secondary != null) {
            float bLeft = pillRight + gap;
            bubbleRect.set(bLeft, pad, bLeft + bubbleSize, pad + bubbleSize);
            bgPaint.setColor(OBSIDIAN_BG);
            bgPaint.setShadowLayer(8f * dp, 0f, 3f * dp, SHADOW_COLOR);
            canvas.drawOval(bubbleRect, bgPaint);
            bgPaint.clearShadowLayer();
            canvas.drawOval(bubbleRect, strokePaint);

            // Colored progress arc ring inside secondary bubble
            ringPaint.setStyle(Paint.Style.STROKE);
            ringPaint.setStrokeWidth(2.6f * dp);
            ringPaint.setStrokeCap(Paint.Cap.BUTT);
            ringPaint.setColor(TRACK_BG);
            float inset = 7f * dp;
            arcRect.set(bubbleRect.left + inset, bubbleRect.top + inset, bubbleRect.right - inset, bubbleRect.bottom - inset);
            canvas.drawArc(arcRect, 0, 360, false, ringPaint);
            ringPaint.setColor(secondary.colorArgb);
            ringPaint.setStrokeCap(Paint.Cap.ROUND);
            float sweep = Math.max(25f, secondary.progressPermille(now) * 0.36f);
            canvas.drawArc(arcRect, -90, sweep, false, ringPaint);

            // Inner tinted dot
            accentPaint.setColor(secondary.colorArgb);
            canvas.drawCircle(bubbleRect.centerX(), bubbleRect.centerY(), 4.5f * dp, accentPaint);
        } else {
            bubbleRect.setEmpty();
        }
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

        // Top row: pillar orb + title + collapse "−" button
        accentPaint.setColor(primary.colorArgb);
        canvas.drawCircle(left + 6f * dp, top + 10f * dp, 5.5f * dp, accentPaint);

        titlePaint.setTextSize(14f * dp);
        String header = TextUtils.ellipsize(primary.label, titlePaint, (right - left) - 110f * dp, TextUtils.TruncateAt.END).toString();
        canvas.drawText(header, left + 18f * dp, top + 14.5f * dp, titlePaint);

        // Collapse chip
        closeRect.set(right - 28f * dp, top - 2f * dp, right + 2f * dp, top + 24f * dp);
        bgPaint.setColor(CARD_SURFACE_BTN);
        canvas.drawRoundRect(closeRect, 12f * dp, 12f * dp, bgPaint);
        btnPaint.setTextSize(15f * dp);
        btnPaint.setColor(INK_MUTED);
        canvas.drawText("–", closeRect.centerX(), closeRect.centerY() + 5f * dp, btnPaint);

        // Big timer readout + subtitle
        float timerY = top + 52f * dp;
        monoPaint.setTextSize(28f * dp);
        canvas.drawText(primary.formattedTimer(now), left, timerY, monoPaint);

        subPaint.setTextSize(12f * dp);
        String sub = TextUtils.ellipsize(primary.richSubtitle(now), subPaint, right - left, TextUtils.TruncateAt.END).toString();
        canvas.drawText(sub, left, timerY + 18f * dp, subPaint);

        // Progress bar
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

        // Optional dual-activity swap chip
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

        // Action row: Pause/Resume | [Lap (run) or +5m (targetSec > 0)] | Finish | Open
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
            String midLabel = "run".equals(primary.type) ? "Lap" : "+5m";
            drawButton(canvas, btnSecondaryRect, midLabel, CARD_SURFACE_BTN, INK_LIGHT);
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
        if (state.isEmpty()) return false;
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                downX = event.getX();
                downY = event.getY();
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
                float x = event.getX();
                float y = event.getY();
                handleTap(x, y);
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
        IslandState.ActivityItem primary = state.getPrimary();
        if (primary == null) return;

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

        // Expanded card hit tests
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
        // Tapping non-button area collapses back to compact pill
        setExpanded(false);
    }
}
