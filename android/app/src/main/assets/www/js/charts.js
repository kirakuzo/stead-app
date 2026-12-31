/**
 * Stead — Accessible, responsive inline SVG charts (zero dependencies).
 * Uses theme tokens so Day Clarity and Evening Rest stay harmonious.
 */

function escapeAttr(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function niceMax(val, floor = 1) {
  const n = Math.max(floor, Number(val) || 0);
  if (n <= 10) return Math.ceil(n);
  const step = n <= 60 ? 10 : n <= 200 ? 25 : 50;
  return Math.ceil(n / step) * step;
}

/**
 * Minimal editorial sparkline for "You vs Yesterday" delta cards.
 * @param {number[]} data
 * @param {string} [color='var(--color-mind)']
 * @param {object} [opts]
 */
export function renderSparkline(data = [], color = 'var(--color-mind)', opts = {}) {
  const width = Number(opts.width) || 120;
  const height = Number(opts.height) || 34;
  const strokeWidth = Number(opts.strokeWidth) || 2;
  const pad = 4;
  const values = Array.isArray(data) && data.length > 0 ? data.map((v) => Number(v) || 0) : [0, 0];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  const id = `sp_${Math.random().toString(36).slice(2, 8)}`;

  const coords = values.map((v, idx) => {
    const x = values.length === 1 ? width / 2 : pad + (idx / (values.length - 1)) * innerW;
    const y = pad + (1 - (v - min) / span) * innerH;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });

  const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x},${y}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1][0]},${height - pad} L${coords[0][0]},${height - pad} Z`;
  const [lastX, lastY] = coords[coords.length - 1];
  const unit = opts.unit ? ` ${opts.unit}` : '';
  const label = opts.label || `Trend from ${values[0]}${unit} to ${values[values.length - 1]}${unit}`;

  return `<svg class="stead-sparkline" viewBox="0 0 ${width} ${height}" width="100%" height="${height}" preserveAspectRatio="none" role="img" aria-label="${escapeAttr(label)}">
    <title>${escapeAttr(label)}</title>
    ${opts.fill !== false ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${escapeAttr(color)}" stop-opacity="0.22"/><stop offset="100%" stop-color="${escapeAttr(color)}" stop-opacity="0.01"/></linearGradient></defs><path d="${areaPath}" fill="url(#${id})" />` : ''}
    <path d="${linePath}" fill="none" stroke="${escapeAttr(color)}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />
    ${opts.showEndDot !== false ? `<circle cx="${lastX}" cy="${lastY}" r="3" fill="${escapeAttr(color)}" />` : ''}
  </svg>`;
}

/**
 * Paired or single weekly bar comparison chart (e.g., Focus mins vs Mindless Scrolling).
 * @param {string[]} days
 * @param {number[]} seriesA
 * @param {number[]} [seriesB]
 * @param {object} [opts]
 */
export function renderWeeklyBars(days = [], seriesA = [], seriesB = null, opts = {}) {
  const width = 560;
  const height = Number(opts.height) || 220;
  const padTop = 18;
  const padRight = 14;
  const padBottom = 34;
  const padLeft = 40;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const hasB = Array.isArray(seriesB) && seriesB.length > 0;
  const labels = days.length > 0 ? days : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const valsA = labels.map((_, i) => Number(seriesA[i]) || 0);
  const valsB = hasB ? labels.map((_, i) => Number(seriesB[i]) || 0) : [];
  const peak = niceMax(Math.max(...valsA, ...(hasB ? valsB : [0]), opts.target || 0), 1);

  const colorA = opts.colorA || 'var(--color-mind, #1F6F63)';
  const colorB = opts.colorB || 'var(--color-move, #C85A32)';
  const labelA = opts.labelA || 'Primary';
  const labelB = opts.labelB || 'Comparison';
  const unit = opts.unit || '';
  const groupW = chartW / labels.length;
  const barW = hasB ? Math.min(20, Math.max(8, groupW * 0.28)) : Math.min(34, Math.max(12, groupW * 0.48));

  const gridSteps = 3;
  let gridSvg = '';
  for (let i = 0; i <= gridSteps; i += 1) {
    const val = Math.round((peak / gridSteps) * i);
    const y = padTop + chartH - (i / gridSteps) * chartH;
    gridSvg += `<line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="var(--hairline, #DDD8CE)" stroke-width="1" stroke-dasharray="${i === 0 ? '' : '3 4'}" />`;
    gridSvg += `<text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--ink-muted, #586360)" font-size="11" font-family="var(--font-mono, monospace)">${val}</text>`;
  }

  let targetSvg = '';
  if (opts.target > 0) {
    const ty = padTop + chartH - (opts.target / peak) * chartH;
    targetSvg = `<line x1="${padLeft}" y1="${ty.toFixed(1)}" x2="${width - padRight}" y2="${ty.toFixed(1)}" stroke="${escapeAttr(colorA)}" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.65" />`;
  }

  const barsSvg = labels
    .map((dayLabel, i) => {
      const cx = padLeft + i * groupW + groupW / 2;
      const a = valsA[i];
      const hA = Math.max(a > 0 ? 3 : 0, (a / peak) * chartH);
      const yA = padTop + chartH - hA;
      const xA = hasB ? cx - barW - 2 : cx - barW / 2;

      let bSvg = '';
      if (hasB) {
        const b = valsB[i];
        const hB = Math.max(b > 0 ? 3 : 0, (b / peak) * chartH);
        const yB = padTop + chartH - hB;
        const xB = cx + 2;
        bSvg = `<rect x="${xB.toFixed(1)}" y="${yB.toFixed(1)}" width="${barW.toFixed(1)}" height="${hB.toFixed(1)}" rx="5" fill="${escapeAttr(colorB)}" opacity="0.82"><title>${escapeAttr(`${dayLabel} — ${labelB}: ${b}${unit}`)}</title></rect>`;
      }

      return `<g>
        <rect x="${xA.toFixed(1)}" y="${yA.toFixed(1)}" width="${barW.toFixed(1)}" height="${hA.toFixed(1)}" rx="5" fill="${escapeAttr(colorA)}"><title>${escapeAttr(`${dayLabel} — ${labelA}: ${a}${unit}`)}</title></rect>
        ${bSvg}
        <text x="${cx.toFixed(1)}" y="${height - 12}" text-anchor="middle" fill="var(--ink-muted, #586360)" font-size="11" font-family="var(--font-body, sans-serif)">${escapeAttr(dayLabel)}</text>
      </g>`;
    })
    .join('');

  const legend = `<div class="chart-legend">
    <span class="chart-legend-item"><span class="dot" style="background:${escapeAttr(colorA)}"></span>${escapeAttr(labelA)}</span>
    ${hasB ? `<span class="chart-legend-item"><span class="dot" style="background:${escapeAttr(colorB)}"></span>${escapeAttr(labelB)}</span>` : ''}
  </div>`;

  const ariaLabel = opts.ariaLabel || `${labelA}${hasB ? ` vs ${labelB}` : ''} over ${labels.length} days`;
  return `<figure class="chart-frame">
    <svg class="stead-chart-svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${escapeAttr(ariaLabel)}">
      <title>${escapeAttr(ariaLabel)}</title>
      ${gridSvg}
      ${targetSvg}
      ${barsSvg}
    </svg>
    ${opts.hideLegend ? '' : legend}
  </figure>`;
}

/**
 * 7-day Sleep Rhythm Arc — clean radial bar rhythm showing sleep hours vs target.
 * @param {Array<{label: string, hrs: number, quality?: number}>} days
 * @param {number} [targetHrs=8]
 */
export function renderSleepArc(days = [], targetHrs = 8) {
  const width = 460;
  const height = 215;
  const cx = width / 2;
  const cy = 186;
  const maxR = 148;
  const minR = 52;
  const goal = Math.max(4, Number(targetHrs) || 8);
  const scaleMax = Math.max(goal + 1.5, 10);
  const items = days.length > 0 ? days : [{ label: 'Today', hrs: 0 }];
  const startDeg = 192;
  const sweepDeg = 156;
  const stepDeg = sweepDeg / items.length;

  function polar(angleDeg, radius) {
    const rad = (angleDeg * Math.PI) / 180;
    return [cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius];
  }

  function arcPath(radius, a0, a1) {
    const [x0, y0] = polar(a0, radius);
    const [x1, y1] = polar(a1, radius);
    const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
    return `M${x0.toFixed(1)},${y0.toFixed(1)} A${radius.toFixed(1)},${radius.toFixed(1)} 0 ${large} 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }

  const goalR = minR + (goal / scaleMax) * (maxR - minR);
  const guideArcs = [0.5, 1].map((f) => {
    const r = minR + f * (maxR - minR);
    return `<path d="${arcPath(r, startDeg, startDeg + sweepDeg)}" fill="none" stroke="var(--hairline, #DDD8CE)" stroke-width="1" stroke-dasharray="3 4" opacity="0.6" />`;
  }).join('');

  const goalArc = `<path d="${arcPath(goalR, startDeg - 3, startDeg + sweepDeg + 3)}" fill="none" stroke="var(--color-warm, #B87A19)" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.8" />`;

  const wedges = items
    .map((item, i) => {
      const a0 = startDeg + i * stepDeg + 3;
      const a1 = startDeg + (i + 1) * stepDeg - 3;
      const hrs = Math.max(0, Number(item.hrs) || 0);
      const rOuter = minR + (Math.min(scaleMax, hrs) / scaleMax) * (maxR - minR);
      const metGoal = hrs >= goal - 0.25;
      const fill = metGoal ? 'var(--color-sleep, #4E5673)' : 'var(--color-sleep-soft, rgba(78,86,115,0.45))';
      const stroke = metGoal ? 'var(--color-sleep, #4E5673)' : 'var(--color-sleep, #4E5673)';

      const [ox0, oy0] = polar(a0, rOuter);
      const [ox1, oy1] = polar(a1, rOuter);
      const [ix1, iy1] = polar(a1, minR);
      const [ix0, iy0] = polar(a0, minR);

      const d = `M${ox0.toFixed(1)},${oy0.toFixed(1)} A${rOuter.toFixed(1)},${rOuter.toFixed(1)} 0 0 1 ${ox1.toFixed(1)},${oy1.toFixed(1)} L${ix1.toFixed(1)},${iy1.toFixed(1)} A${minR},${minR} 0 0 0 ${ix0.toFixed(1)},${iy0.toFixed(1)} Z`;

      const midA = (a0 + a1) / 2;
      const [lx, ly] = polar(midA, maxR + 18);
      const [vx, vy] = polar(midA, Math.max(minR + 16, rOuter - 16));

      return `<g>
        <path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="0.6" opacity="${hrs > 0 ? 0.92 : 0.25}"><title>${escapeAttr(`${item.label}: ${hrs.toFixed(1)}h (goal ${goal}h)`)}</title></path>
        ${hrs > 0 ? `<text x="${vx.toFixed(1)}" y="${vy.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="${metGoal ? 'var(--color-sleep-contrast, #FFFFFF)' : 'var(--ink, #1C2422)'}" font-size="10.5" font-weight="600" font-family="var(--font-mono, monospace)">${hrs.toFixed(1)}</text>` : ''}
        <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="var(--ink-muted, #586360)" font-size="11" font-family="var(--font-body, sans-serif)">${escapeAttr(item.label)}</text>
      </g>`;
    })
    .join('');

  const avgHrs = items.length ? items.reduce((s, d) => s + (Number(d.hrs) || 0), 0) / items.length : 0;

  return `<figure class="chart-frame">
    <svg class="stead-chart-svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${escapeAttr(`7-day sleep arc averaging ${avgHrs.toFixed(1)} hours against a ${goal} hour target`)}">
      <title>Sleep Rhythm Arc</title>
      ${guideArcs}
      ${goalArc}
      ${wedges}
      <text x="${cx}" y="${cy - 22}" text-anchor="middle" fill="var(--ink, #1C2422)" font-size="22" font-weight="600" font-family="var(--font-mono, monospace)">${avgHrs.toFixed(1)}h</text>
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="var(--ink-muted, #586360)" font-size="11" font-family="var(--font-body, sans-serif)">avg · goal ${goal.toFixed(1)}h</text>
    </svg>
    <div class="chart-legend">
      <span class="chart-legend-item"><span class="dot" style="background:var(--color-sleep, #4E5673)"></span>Met target</span>
      <span class="chart-legend-item"><span class="dot" style="background:var(--color-warm, #B87A19)"></span>${goal.toFixed(1)}h rhythm goal</span>
    </div>
  </figure>`;
}

/**
 * Compounding "+1% better than yesterday" curve vs flat zero-action baseline.
 * @param {Array<{day: number, label: string, stead: number, baseline: number, actual?: number|null}>} days
 */
export function renderCompoundingCurve(days = [], opts = {}) {
  const width = 580;
  const height = Number(opts.height) || 210;
  const padTop = 22;
  const padRight = 56;
  const padBottom = 34;
  const padLeft = 40;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const list = Array.isArray(days) && days.length > 1
    ? days
    : Array.from({ length: 30 }, (_, i) => ({
        day: i + 1,
        label: i === 0 ? 'Day 1' : i === 29 ? 'Day 30' : `D${i + 1}`,
        stead: Math.pow(1.01, i),
        baseline: 1.0,
        actual: null,
      }));

  const maxY = Math.max(1.38, ...list.map((p) => Math.max(p.stead || 1, p.actual || 1))) * 1.04;
  const minY = 0.94;
  const spanY = maxY - minY;

  const xOf = (idx) => padLeft + (idx / (list.length - 1)) * chartW;
  const yOf = (val) => padTop + (1 - (val - minY) / spanY) * chartH;

  const steadLine = list.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p.stead).toFixed(1)}`).join(' ');
  const steadArea = `${steadLine} L${xOf(list.length - 1).toFixed(1)},${yOf(1.0).toFixed(1)} L${xOf(0).toFixed(1)},${yOf(1.0).toFixed(1)} Z`;
  const baseLine = `M${xOf(0).toFixed(1)},${yOf(1.0).toFixed(1)} L${xOf(list.length - 1).toFixed(1)},${yOf(1.0).toFixed(1)}`;

  const actualPts = list.map((p, i) => (p.actual != null ? [xOf(i), yOf(p.actual), p.actual, p.label] : null)).filter(Boolean);
  const actualLine = actualPts.length > 1
    ? actualPts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
    : '';
  const lastActual = actualPts.length > 0 ? actualPts[actualPts.length - 1] : null;

  const finalStead = list[list.length - 1].stead;
  const endPct = Math.round((finalStead - 1) * 100);
  const gradId = `cc_${Math.random().toString(36).slice(2, 8)}`;

  const yTicks = [1.0, 1.15, 1.3].filter((v) => v <= maxY + 0.02);
  const gridSvg = yTicks
    .map((v) => {
      const y = yOf(v);
      return `<line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="var(--hairline, #DDD8CE)" stroke-width="1" stroke-dasharray="3 4" />
      <text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--ink-muted, #586360)" font-size="10.5" font-family="var(--font-mono, monospace)">${v.toFixed(2)}x</text>`;
    })
    .join('');

  const midIdx = Math.floor(list.length / 2);
  const xLabels = [0, midIdx, list.length - 1]
    .map((idx) => `<text x="${xOf(idx).toFixed(1)}" y="${height - 12}" text-anchor="middle" fill="var(--ink-muted, #586360)" font-size="11" font-family="var(--font-body, sans-serif)">${escapeAttr(list[idx].label)}</text>`)
    .join('');

  return `<figure class="chart-frame">
    <svg class="stead-chart-svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${escapeAttr(`Compounding 1% better than yesterday reaches +${endPct}% over ${list.length} days compared to flat baseline.`)}">
      <title>Compounding 1% Better Curve</title>
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--color-mind, #1F6F63)" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="var(--color-mind, #1F6F63)" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      ${gridSvg}
      <path d="${steadArea}" fill="url(#${gradId})" />
      <path d="${baseLine}" fill="none" stroke="var(--ink-muted, #586360)" stroke-width="1.4" stroke-dasharray="5 5" opacity="0.65" />
      <path d="${steadLine}" fill="none" stroke="var(--color-mind, #1F6F63)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      ${actualLine ? `<path d="${actualLine}" fill="none" stroke="var(--color-warm, #B87A19)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${lastActual ? `<circle cx="${lastActual[0].toFixed(1)}" cy="${lastActual[1].toFixed(1)}" r="4.5" fill="var(--color-warm, #B87A19)" stroke="var(--surface, #FFFFFF)" stroke-width="1.8"><title>${escapeAttr(`Your gentle pace (${lastActual[3]}): ${lastActual[2].toFixed(2)}x`)}</title></circle>` : ''}
      <circle cx="${xOf(list.length - 1).toFixed(1)}" cy="${yOf(finalStead).toFixed(1)}" r="4" fill="var(--color-mind, #1F6F63)" />
      <text x="${(xOf(list.length - 1) + 8).toFixed(1)}" y="${(yOf(finalStead) + 4).toFixed(1)}" fill="var(--color-mind, #1F6F63)" font-size="11.5" font-weight="600" font-family="var(--font-mono, monospace)">+${endPct}%</text>
      <text x="${(xOf(list.length - 1) + 8).toFixed(1)}" y="${(yOf(1.0) + 4).toFixed(1)}" fill="var(--ink-muted, #586360)" font-size="10.5" font-family="var(--font-mono, monospace)">Base</text>
      ${xLabels}
    </svg>
    <div class="chart-legend">
      <span class="chart-legend-item"><span class="dot" style="background:var(--color-mind, #1F6F63)"></span>+1% daily pace</span>
      ${actualLine ? `<span class="chart-legend-item"><span class="dot" style="background:var(--color-warm, #B87A19)"></span>Your recent pace</span>` : ''}
      <span class="chart-legend-item"><span class="dot" style="background:var(--ink-muted, #586360)"></span>Flat baseline</span>
    </div>
  </figure>`;
}

/**
 * 24-hour humane "Work to Live" circadian balance wheel.
 * @param {object} pillars - `{ restore, focus, move, live }` hours summing ~24
 * @param {number} [workStopHour=18]
 * @param {number} [currentHour]
 * @param {object} [opts]
 */
export function renderBalanceWheel(pillars = {}, workStopHour = 18, currentHour = new Date().getHours() + new Date().getMinutes() / 60, opts = {}) {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const r = 102;
  const strokeW = 24;
  const circumference = 2 * Math.PI * r;

  const restore = Math.max(0, Number(pillars.restore) || 8);
  const focus = Math.max(0, Number(pillars.focus) || 8);
  const move = Math.max(0, Number(pillars.move) || 1);
  const live = Math.max(0, Number(pillars.live) || Math.max(0, 24 - restore - focus - move));
  const total = restore + focus + move + live || 24;

  const segments = [
    { key: 'restore', label: 'Restore', hrs: restore, color: 'var(--color-sleep, #4E5673)' },
    { key: 'move', label: 'Move', hrs: move, color: 'var(--color-move, #C85A32)' },
    { key: 'focus', label: 'Work / Focus', hrs: focus, color: 'var(--color-mind, #1F6F63)' },
    { key: 'live', label: 'Live', hrs: live, color: 'var(--color-warm, #B87A19)' },
  ];

  // Rotate clock so 00:00 sits at top (-90deg)
  let offsetHrs = 0;
  const arcsSvg = segments
    .map((seg) => {
      const len = (seg.hrs / total) * circumference;
      const gap = 3;
      const drawLen = Math.max(0, len - gap);
      const dashOffset = -(offsetHrs / total) * circumference;
      offsetHrs += seg.hrs;
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="${strokeW}" stroke-dasharray="${drawLen.toFixed(2)} ${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" stroke-linecap="butt"><title>${escapeAttr(`${seg.label}: ${seg.hrs.toFixed(1)}h`)}</title></circle>`;
    })
    .join('');

  // Clock ticks for 0, 6, 12, 18
  const ticks = [0, 6, 12, 18]
    .map((hr) => {
      const rad = ((hr / 24) * 360 - 90) * (Math.PI / 180);
      const tx = cx + Math.cos(rad) * (r + 24);
      const ty = cy + Math.sin(rad) * (r + 24);
      const lbl = hr === 0 ? '24h' : `${String(hr).padStart(2, '0')}`;
      return `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="var(--ink-muted, #586360)" font-size="10.5" font-family="var(--font-mono, monospace)">${lbl}</text>`;
    })
    .join('');

  // Hard-stop cutoff marker
  const stopRad = ((Number(workStopHour) / 24) * 360 - 90) * (Math.PI / 180);
  const sx1 = cx + Math.cos(stopRad) * (r - strokeW / 2 - 4);
  const sy1 = cy + Math.sin(stopRad) * (r - strokeW / 2 - 4);
  const sx2 = cx + Math.cos(stopRad) * (r + strokeW / 2 + 5);
  const sy2 = cy + Math.sin(stopRad) * (r + strokeW / 2 + 5);

  // Current hour needle
  const curRad = ((Number(currentHour) / 24) * 360 - 90) * (Math.PI / 180);
  const nx = cx + Math.cos(curRad) * r;
  const ny = cy + Math.sin(curRad) * r;

  const legendHtml = opts.hideLegend
    ? ''
    : `<div class="chart-legend">
      ${segments.map((s) => `<span class="chart-legend-item"><span class="dot" style="background:${s.color}"></span>${escapeAttr(s.label)} <strong>${s.hrs.toFixed(1)}h</strong></span>`).join('')}
    </div>`;

  return `<figure class="chart-frame">
    <svg class="stead-wheel-svg" viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size}px;margin-inline:auto;display:block" role="img" aria-label="${escapeAttr(`24-hour life balance: ${restore.toFixed(1)}h restore, ${focus.toFixed(1)}h focus, ${move.toFixed(1)}h move, ${live.toFixed(1)}h live. Work stops at ${workStopHour}:00.`)}">
      <title>24-Hour Work-to-Live Balance Wheel</title>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface-muted, #ECE9E0)" stroke-width="${strokeW}" />
      ${arcsSvg}
      ${ticks}
      <line x1="${sx1.toFixed(1)}" y1="${sy1.toFixed(1)}" x2="${sx2.toFixed(1)}" y2="${sy2.toFixed(1)}" stroke="var(--ink, #1C2422)" stroke-width="2.6" stroke-linecap="round"><title>Work hard-stop: ${String(workStopHour).padStart(2, '0')}:00</title></line>
      <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="5.5" fill="var(--surface, #FFFFFF)" stroke="var(--ink, #1C2422)" stroke-width="2.4"><title>Now</title></circle>
      <text x="${cx}" y="${cy - 10}" text-anchor="middle" fill="var(--ink, #1C2422)" font-size="28" font-weight="600" font-family="var(--font-display, Georgia, serif)">${live.toFixed(1)}h</text>
      <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="var(--ink-muted, #586360)" font-size="11.5" font-weight="600" letter-spacing="0.06em" font-family="var(--font-body, sans-serif)">YOURS TO LIVE</text>
      <text x="${cx}" y="${cy + 32}" text-anchor="middle" fill="var(--color-warm, #B87A19)" font-size="10.5" font-family="var(--font-mono, monospace)">stop ${String(workStopHour).padStart(2, '0')}:00</text>
    </svg>
    ${legendHtml}
  </figure>`;
}

export const charts = {
  renderSparkline,
  renderWeeklyBars,
  renderSleepArc,
  renderCompoundingCurve,
  renderBalanceWheel,
};
