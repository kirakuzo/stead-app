/**
 * Stead — Today View ("Better Than Yesterday" Daily Compass)
 * Editorial morning hero, live work hard-stop countdown, You vs. Yesterday deltas,
 * one-tap Atomic Island launch bar, compounding +1% curve, and daily quick-check.
 */

const MOOD_LABELS = ['', 'Drained', 'Low', 'Steady', 'Good', 'Clear'];
const ENERGY_LABELS = ['', 'Empty', 'Tired', 'Balanced', 'Alert', 'Bright'];

const ICONS = {
  run: '<svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="4.5" r="1.8"/><path d="M9.5 21l2.2-5.4 3.3 2.1V21M6 12.5l3.3-3.2 4.2 1.2 2.5 2.5H19M11.7 15.6l1.8-5.1"/></svg>',
  study: '<svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5V5.8A2.8 2.8 0 0 1 6.8 3H20v14H6.8A2.8 2.8 0 0 0 4 19.8z"/><path d="M4 19.8A2.2 2.2 0 0 0 6.2 22H20"/><path d="M9 8h6M9 12h4"/></svg>',
  sleep: '<svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11z"/></svg>',
  detox: '<svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21c4.5-3.2 7.5-6.6 7.5-11a7.5 7.5 0 1 0-15 0c0 4.4 3 7.8 7.5 11z"/><path d="M12 10v7"/><path d="M9 12.5c1.2.4 2.2 1.2 3 2.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7"/></svg>',
  flame: '<svg viewBox="0 0 24 24" width="15" height="15" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
};

function defaultEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getGreeting(hour) {
  if (hour < 5) return 'Quiet night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Rest gently';
}

function formatReadableDate(date = new Date()) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

function formatCutoffBadge(cutoff) {
  if (cutoff.status === 'before') {
    const h = Math.floor(cutoff.remainingMins / 60);
    const m = cutoff.remainingMins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }
  if (cutoff.status === 'during') {
    const h = Math.floor(cutoff.remainingMins / 60);
    const m = cutoff.remainingMins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }
  return cutoff.phaseKey === 'restore' ? 'Rest Time' : 'Off the Clock';
}

function formatDeltaChip(deltaObj, suffixLabel = '') {
  if (!deltaObj) return { dir: 'flat', text: 'Even' };
  const dir = deltaObj.improved === true ? 'up' : deltaObj.improved === false ? 'down' : 'flat';
  const arrow = deltaObj.direction === 'up' ? '↑ ' : deltaObj.direction === 'down' ? '↓ ' : '→ ';
  return {
    dir,
    text: `${arrow}${deltaObj.deltaFormatted}${suffixLabel ? ` ${suffixLabel}` : ''}`,
  };
}

function renderDeltaCardHtml({ pillar, label, value, unit, subText, delta, series, colorVar, sparkUnit }) {
  const chip = formatDeltaChip(delta, '');
  const spark = series.length
    ? `<div class="delta-spark">${colorVar}</div>`
    : '';
  return `<article class="delta-card" data-pillar="${pillar}">
    <div class="delta-card-head">
      <span class="delta-card-label">${label}</span>
      <span class="delta-chip" data-dir="${chip.dir}">${chip.text}</span>
    </div>
    <div>
      <div class="delta-card-value">${value}<span class="delta-card-unit">${unit}</span></div>
      ${subText ? `<p class="xs muted">${subText}</p>` : ''}
    </div>
    <div class="delta-card-foot">
      <span class="xs muted">Yesterday: <span class="mono">${delta.yesterday}${sparkUnit}</span></span>
      ${spark}
    </div>
  </article>`;
}

export function render(container, ctx) {
  const esc = ctx.escapeHtml || defaultEsc;
  const { store, island, charts, bridge } = ctx;

  let cutoffTimer = null;
  let unsubStore = null;

  function buildData() {
    const state = store.getState();
    const today = store.getTodayMetrics();
    const deltas = store.getDeltas();
    const streak = store.getStreak();
    const cutoff = store.getWorkCutoffInfo();
    const last7Keys = store.getLastNDaysKeys(7);
    const activeSkills = store.getActiveSkills();

    return {
      state,
      profile: state.profile,
      today,
      deltas,
      streak,
      cutoff,
      activeSkills,
      series: {
        study: last7Keys.map((k) => store.getDay(k).studyMins || 0),
        run: last7Keys.map((k) => store.getDay(k).runKm || 0),
        sleep: last7Keys.map((k) => store.getDay(k).sleepHrs || 0),
        phoneFree: last7Keys.map((k) => store.getDay(k).phoneFreeHrs || 0),
        pages: last7Keys.map((k) => store.getDay(k).pagesRead || 0),
      },
    };
  }

  function renderCutoffInto(root) {
    const cutoff = store.getWorkCutoffInfo();
    const timeEl = root.querySelector('[data-cutoff-time]');
    const labelEl = root.querySelector('[data-cutoff-label]');
    const barEl = root.querySelector('[data-cutoff-progress]');
    if (timeEl) timeEl.textContent = formatCutoffBadge(cutoff);
    if (labelEl) labelEl.textContent = cutoff.label;
    if (barEl) barEl.style.inlineSize = `${Math.round(cutoff.progress * 100)}%`;
  }

  function renderScalePicker(field, currentVal, labels, pillar) {
    return `<div class="scale-picker" data-pillar="${pillar}" role="group" aria-label="${field === 'moodScore' ? 'Mood score from 1 to 5' : 'Energy score from 1 to 5'}">
      ${[1, 2, 3, 4, 5]
        .map(
          (n) => `<button type="button" class="scale-btn" data-scale-field="${field}" data-scale-val="${n}" aria-pressed="${currentVal === n}" aria-label="${n} out of 5 — ${labels[n]}">${n}</button>`
        )
        .join('')}
    </div>`;
  }

  function paintFull() {
    const d = buildData();
    const now = new Date();
    const firstSkill = d.activeSkills[0];
    const hourStr = `${String(d.profile.workStopHour).padStart(2, '0')}:00`;
    const sampleNotice = d.state.meta?.isSampleData
      ? `<div class="cluster">
          <span class="badge" data-pillar="warm">Starter 14-day journey loaded</span>
          <button type="button" class="btn btn-ghost btn-sm" data-goto-rhythm>Customize or reset</button>
        </div>`
      : '';

    const deltaCardsHtml = [
      renderDeltaCardHtml({
        pillar: 'mind',
        label: 'Deep Study',
        value: esc(d.today.studyMins),
        unit: 'min',
        subText: `Goal ${esc(d.profile.dailyGoals.studyMins)}m`,
        delta: d.deltas.study,
        series: d.series.study,
        colorVar: charts.renderSparkline(d.series.study, 'var(--color-mind)', { unit: 'm', label: '7-day deep study trend' }),
        sparkUnit: 'm',
      }),
      renderDeltaCardHtml({
        pillar: 'move',
        label: 'Run & Move',
        value: esc(Number(d.today.runKm).toFixed(1)),
        unit: 'km',
        subText: `${esc(d.today.runMins || 0)} min moving`,
        delta: d.deltas.run,
        series: d.series.run,
        colorVar: charts.renderSparkline(d.series.run, 'var(--color-move)', { unit: 'km', label: '7-day run distance trend' }),
        sparkUnit: 'km',
      }),
      renderDeltaCardHtml({
        pillar: 'sleep',
        label: 'Sleep',
        value: esc(Number(d.today.sleepHrs).toFixed(1)),
        unit: 'hrs',
        subText: d.today.sleepQuality ? `Quality ${d.today.sleepQuality}/5` : 'Log quality in Body',
        delta: d.deltas.sleep,
        series: d.series.sleep,
        colorVar: charts.renderSparkline(d.series.sleep, 'var(--color-sleep)', { unit: 'h', label: '7-day sleep hours trend' }),
        sparkUnit: 'h',
      }),
      renderDeltaCardHtml({
        pillar: 'detox',
        label: 'Phone-Free',
        value: esc(Number(d.today.phoneFreeHrs).toFixed(1)),
        unit: 'hrs',
        subText: (() => {
          const u = store.getUsageStats ? store.getUsageStats() : { granted: false };
          return u.granted
            ? `Real screen: ${u.todayScreenMins}m · Brainrot: ${u.todayBrainrotMins}m`
            : `${esc(d.today.brainrotUrgesSurfed)} urges surfed today`;
        })(),
        delta: d.deltas.screenFree,
        series: d.series.phoneFree,
        colorVar: charts.renderSparkline(d.series.phoneFree, 'var(--color-detox)', { unit: 'h', label: '7-day phone-free trend' }),
        sparkUnit: 'h',
      }),
      renderDeltaCardHtml({
        pillar: 'know',
        label: 'Knowledge',
        value: esc(d.today.pagesRead),
        unit: 'pages',
        subText: `${esc(d.today.notesAdded)} note${d.today.notesAdded === 1 ? '' : 's'} saved today`,
        delta: d.deltas.knowledge,
        series: d.series.pages,
        colorVar: charts.renderSparkline(d.series.pages, 'var(--color-know)', { unit: 'p', label: '7-day pages read trend' }),
        sparkUnit: 'p',
      }),
    ].join('');

    const compoundingSvg = charts.renderCompoundingCurve(store.getCompoundingCurve(30), { height: 220 });

    const permHealth = bridge.isAndroid() && bridge.getPermissionHealth ? bridge.getPermissionHealth() : null;
    const androidSetupBanner = permHealth && permHealth.criticalMissing > 0
      ? `<aside class="setup-banner" data-tone="warm" aria-label="Android setup needed">
          <div class="setup-banner-main">
            <span class="icon-badge" data-pillar="warm">${ICONS.clock}</span>
            <div class="setup-banner-copy">
              <div class="setup-banner-title">Finish Android 16 Setup · ${permHealth.score}/${permHealth.total} ready</div>
              <div class="setup-banner-sub">${permHealth.criticalMissing} essential permission${permHealth.criticalMissing === 1 ? '' : 's'} needed to keep your Atomic Island alive around the camera cutout &amp; on the home screen.</div>
            </div>
          </div>
          <div class="setup-banner-actions">
            <button type="button" class="btn btn-primary btn-sm" data-pillar="warm" data-goto-rhythm>Open Setup Hub</button>
          </div>
        </aside>`
      : '';

    const liveUsage = store.getUsageStats ? store.getUsageStats() : { granted: false };
    const realUsageChip = liveUsage.granted
      ? `<div class="cluster">
          <span class="badge" data-pillar="move">Real screen today: ${liveUsage.todayScreenMins}m</span>
          <span class="badge" data-pillar="detox">Brainrot: ${liveUsage.todayBrainrotMins}m · ${liveUsage.pickupsToday} pickups</span>
        </div>`
      : '';

    container.innerHTML = `<div class="view-stack view-enter">
      ${androidSetupBanner}
      <!-- Editorial Hero Banner -->
      <section class="hero-banner" aria-labelledby="today-heading">
        <div class="hero-media">
          <img src="./assets/hero-horizon.png" alt="Warm sunlit morning hills viewed beside a calm wooden desk, open notebook, and ceramic mug" loading="eager">
        </div>
        <div class="hero-content">
          <div class="split-row">
            <span class="eyebrow">${esc(formatReadableDate(now))}</span>
            ${d.streak > 0 ? `<span class="badge" data-pillar="mind">${ICONS.flame}<span>${d.streak}-day steady streak</span></span>` : ''}
          </div>
          <div class="stack-sm">
            <h1 id="today-heading" tabindex="-1">${esc(getGreeting(now.getHours()))}, ${esc(d.profile.name)}</h1>
            <p class="hero-mantra">Work to live, not live to work.</p>
          </div>
          <div class="hero-cutoff-bar" data-pillar="warm">
            <div class="stack-sm" style="gap:2px;flex:1;min-inline-size:160px">
              <span class="xs" style="font-weight:600;letter-spacing:0.03em;text-transform:uppercase;">Work Hard-Stop · ${esc(hourStr)}</span>
              <span class="small" data-cutoff-label>${esc(d.cutoff.label)}</span>
              <div class="progress-track" data-pillar="warm" style="margin-block-start:6px;background:color-mix(in oklab, var(--color-warm) 18%, transparent)">
                <div class="progress-fill" data-cutoff-progress style="inline-size:${Math.round(d.cutoff.progress * 100)}%"></div>
              </div>
            </div>
            <div class="hero-cutoff-time" data-cutoff-time>${esc(formatCutoffBadge(d.cutoff))}</div>
          </div>
          ${realUsageChip}
          ${sampleNotice}
        </div>
      </section>

      <!-- Quick Atomic Island Launch Bar -->
      <section class="section" aria-labelledby="quick-launch-title">
        <div class="section-head">
          <h2 id="quick-launch-title">Start in the Atomic Island</h2>
          <span class="xs muted">One tap launches your live floating capsule anywhere in Stead</span>
        </div>
        <div class="launch-strip">
          <button type="button" class="launch-btn" data-pillar="move" data-launch="run">
            <span class="icon-badge">${ICONS.run}</span>
            <span class="launch-btn-text">
              <span class="launch-btn-title">Start Run</span>
              <span class="launch-btn-sub">Goal ${esc(d.profile.dailyGoals.runKm)} km · live pace</span>
            </span>
          </button>
          <button type="button" class="launch-btn" data-pillar="mind" data-launch="study">
            <span class="icon-badge">${ICONS.study}</span>
            <span class="launch-btn-text">
              <span class="launch-btn-title">Deep Study</span>
              <span class="launch-btn-sub">${esc(firstSkill ? firstSkill.name : '25m focus session')}</span>
            </span>
          </button>
          <button type="button" class="launch-btn" data-pillar="sleep" data-launch="sleep">
            <span class="icon-badge">${ICONS.sleep}</span>
            <span class="launch-btn-text">
              <span class="launch-btn-title">Sleep Wind-Down</span>
              <span class="launch-btn-sub">4-4-6 breathing orb</span>
            </span>
          </button>
          <button type="button" class="launch-btn" data-pillar="detox" data-launch="detox">
            <span class="icon-badge">${ICONS.detox}</span>
            <span class="launch-btn-text">
              <span class="launch-btn-title">Detox Lock</span>
              <span class="launch-btn-sub">30m phone-free shield</span>
            </span>
          </button>
        </div>
      </section>

      <!-- You vs Yesterday Delta Cards -->
      <section class="section" aria-labelledby="deltas-title">
        <div class="section-head">
          <h2 id="deltas-title">You vs. Yesterday</h2>
          <span class="small muted">The only honest comparison is your own previous day.</span>
        </div>
        <div class="grid grid-delta" data-deltas-grid>${deltaCardsHtml}</div>
      </section>

      <!-- Compounding Curve + Daily Quick-Check -->
      <div class="grid grid-asymmetric">
        <section class="card stack" aria-labelledby="compound-title">
          <div class="section-head">
            <div>
              <h2 id="compound-title">Compounding +1% Better</h2>
              <p class="small muted">Small repeatable days outperform dramatic burnouts every single time.</p>
            </div>
            <span class="badge" data-pillar="mind">+33% in 30 days</span>
          </div>
          <div class="chart-frame" data-compounding-frame>${compoundingSvg}</div>
          <p class="xs muted">Your recent pace reflects study, movement, sleep, and phone-free hours compared against your own gentle daily goals — never strangers on a feed.</p>
        </section>

        <section class="card stack" aria-labelledby="quickcheck-title">
          <div class="section-head">
            <h2 id="quickcheck-title">Daily Quick-Check</h2>
            <span class="xs muted">Gentle check-in</span>
          </div>

          <div class="stack-sm">
            <div class="split-row">
              <span class="small" style="font-weight:600">Mood</span>
              <span class="xs muted" data-mood-label>${d.today.moodScore ? `${d.today.moodScore}/5 · ${MOOD_LABELS[d.today.moodScore]}` : 'Tap to log'}</span>
            </div>
            ${renderScalePicker('moodScore', d.today.moodScore, MOOD_LABELS, 'mind')}
          </div>

          <div class="stack-sm">
            <div class="split-row">
              <span class="small" style="font-weight:600">Energy</span>
              <span class="xs muted" data-energy-label>${d.today.energyScore ? `${d.today.energyScore}/5 · ${ENERGY_LABELS[d.today.energyScore]}` : 'Tap to log'}</span>
            </div>
            ${renderScalePicker('energyScore', d.today.energyScore, ENERGY_LABELS, 'warm')}
          </div>

          <hr class="divider">

          <div class="row-item" style="flex-wrap:nowrap;gap:12px">
            <div style="min-inline-size:0;flex:1">
              <div class="small" style="font-weight:600">Water glasses</div>
              <div class="xs muted">Hydration anchors focus & mood</div>
            </div>
            <div class="cluster" style="flex-wrap:nowrap;flex-shrink:0;gap:6px">
              <button type="button" class="btn btn-secondary btn-icon btn-sm" data-water-delta="-1" aria-label="Decrease water glasses">−</button>
              <span class="mono" style="min-inline-size:2ch;text-align:center;font-weight:700" data-water-count>${esc(d.today.waterGlasses)}</span>
              <button type="button" class="btn btn-secondary btn-icon btn-sm" data-water-delta="1" aria-label="Increase water glasses">+</button>
            </div>
          </div>

          <div class="stack-sm">
            <label class="check-row" data-pillar="warm">
              <input type="checkbox" data-today-bool="sunlightDone" ${d.today.sunlightDone ? 'checked' : ''}>
              <span class="check-label small">Got 10 minutes of natural daylight</span>
            </label>
            <label class="check-row" data-pillar="detox">
              <input type="checkbox" data-today-bool="phoneFreeMorning" ${d.today.phoneFreeMorning ? 'checked' : ''}>
              <span class="check-label small">Kept my first morning minutes phone-free</span>
            </label>
            <label class="check-row" data-pillar="mind">
              <input type="checkbox" data-today-bool="workStoppedOnTime" ${d.today.workStoppedOnTime ? 'checked' : ''}>
              <span class="check-label small">Closed work by my ${esc(hourStr)} hard stop</span>
            </label>
          </div>
        </section>
      </div>

      <!-- Today's Real Win + Calm Detox CTA -->
      <div class="grid grid-2">
        <section class="card stack" aria-labelledby="real-win-title">
          <div class="split-row">
            <h2 id="real-win-title" style="font-size:var(--text-xl)">Today’s Real Win</h2>
            <span class="badge" data-pillar="warm">Not perfection</span>
          </div>
          <p class="small muted">One honest thing that moved your real life forward today — even five quiet minutes count.</p>
          <form class="stack-sm" data-win-form>
            <label for="today-real-win-input" class="visually-hidden">Today's real win</label>
            <textarea id="today-real-win-input" class="textarea" rows="3" maxlength="300" placeholder="e.g., Finished my walk without checking my phone once.">${esc(d.today.reflection?.smallWin || '')}</textarea>
            <div class="split-row">
              <span class="xs muted" data-win-status>${d.today.reflection?.smallWin ? 'Saved locally' : 'Kept privately on this device'}</span>
              <button type="submit" class="btn btn-primary btn-sm" data-pillar="mind">${ICONS.check}<span>Save Win</span></button>
            </div>
          </form>
        </section>

        <section class="card stack" data-pillar="detox" aria-labelledby="detox-cta-title">
          <div class="split-row">
            <h2 id="detox-cta-title" style="font-size:var(--text-xl)">Feed noise feeling loud?</h2>
            <span class="badge" data-pillar="detox">Reality Check</span>
          </div>
          <p class="small muted">Most overnight-millionaire reels and 4 AM grind clips edit out luck, sleep debt, and paid courses. Pause, check the claim, or surf the urge for 90 calm seconds.</p>
          <div class="cluster" style="margin-block-start:auto">
            <button type="button" class="btn btn-primary btn-sm" data-goto-detox>Open Reality Check ${ICONS.arrowRight}</button>
            <button type="button" class="btn btn-soft btn-sm" data-quick-surf>Start Detox Shield</button>
          </div>
        </section>
      </div>
    </div>`;

    bindEvents();
  }

  function refreshSurgical() {
    const d = buildData();
    const deltasGrid = container.querySelector('[data-deltas-grid]');
    if (deltasGrid) {
      deltasGrid.innerHTML = [
        renderDeltaCardHtml({
          pillar: 'mind',
          label: 'Deep Study',
          value: esc(d.today.studyMins),
          unit: 'min',
          subText: `Goal ${esc(d.profile.dailyGoals.studyMins)}m`,
          delta: d.deltas.study,
          series: d.series.study,
          colorVar: charts.renderSparkline(d.series.study, 'var(--color-mind)', { unit: 'm', label: '7-day deep study trend' }),
          sparkUnit: 'm',
        }),
        renderDeltaCardHtml({
          pillar: 'move',
          label: 'Run & Move',
          value: esc(Number(d.today.runKm).toFixed(1)),
          unit: 'km',
          subText: `${esc(d.today.runMins || 0)} min moving`,
          delta: d.deltas.run,
          series: d.series.run,
          colorVar: charts.renderSparkline(d.series.run, 'var(--color-move)', { unit: 'km', label: '7-day run distance trend' }),
          sparkUnit: 'km',
        }),
        renderDeltaCardHtml({
          pillar: 'sleep',
          label: 'Sleep',
          value: esc(Number(d.today.sleepHrs).toFixed(1)),
          unit: 'hrs',
          subText: d.today.sleepQuality ? `Quality ${d.today.sleepQuality}/5` : 'Log quality in Body',
          delta: d.deltas.sleep,
          series: d.series.sleep,
          colorVar: charts.renderSparkline(d.series.sleep, 'var(--color-sleep)', { unit: 'h', label: '7-day sleep hours trend' }),
          sparkUnit: 'h',
        }),
        renderDeltaCardHtml({
          pillar: 'detox',
          label: 'Phone-Free',
          value: esc(Number(d.today.phoneFreeHrs).toFixed(1)),
          unit: 'hrs',
          subText: `${esc(d.today.brainrotUrgesSurfed)} urges surfed today`,
          delta: d.deltas.screenFree,
          series: d.series.phoneFree,
          colorVar: charts.renderSparkline(d.series.phoneFree, 'var(--color-detox)', { unit: 'h', label: '7-day phone-free trend' }),
          sparkUnit: 'h',
        }),
        renderDeltaCardHtml({
          pillar: 'know',
          label: 'Knowledge',
          value: esc(d.today.pagesRead),
          unit: 'pages',
          subText: `${esc(d.today.notesAdded)} note${d.today.notesAdded === 1 ? '' : 's'} saved today`,
          delta: d.deltas.knowledge,
          series: d.series.pages,
          colorVar: charts.renderSparkline(d.series.pages, 'var(--color-know)', { unit: 'p', label: '7-day pages read trend' }),
          sparkUnit: 'p',
        }),
      ].join('');
    }
    const compFrame = container.querySelector('[data-compounding-frame]');
    if (compFrame) {
      compFrame.innerHTML = charts.renderCompoundingCurve(store.getCompoundingCurve(30), { height: 220 });
    }
    const waterEl = container.querySelector('[data-water-count]');
    if (waterEl) waterEl.textContent = String(d.today.waterGlasses);

    const moodLbl = container.querySelector('[data-mood-label]');
    if (moodLbl) moodLbl.textContent = d.today.moodScore ? `${d.today.moodScore}/5 · ${MOOD_LABELS[d.today.moodScore]}` : 'Tap to log';
    const energyLbl = container.querySelector('[data-energy-label]');
    if (energyLbl) energyLbl.textContent = d.today.energyScore ? `${d.today.energyScore}/5 · ${ENERGY_LABELS[d.today.energyScore]}` : 'Tap to log';

    container.querySelectorAll('[data-scale-field]').forEach((btn) => {
      const f = btn.dataset.scaleField;
      const v = Number(btn.dataset.scaleVal);
      btn.setAttribute('aria-pressed', String(d.today[f] === v));
    });

    renderCutoffInto(container);
  }

  function bindEvents() {
    container.querySelectorAll('[data-launch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.launch;
        const st = store.getState();
        const goals = st.profile.dailyGoals;
        bridge.triggerHaptic('light');
        if (kind === 'run') {
          island.startActivity('run', { label: 'Easy Run', targetKm: goals.runKm, mode: 'run' });
          island.expand('run');
        } else if (kind === 'study') {
          const sk = store.getActiveSkills()[0];
          island.startActivity('study', {
            label: sk ? sk.name : 'Deep Study',
            skillId: sk ? sk.id : null,
            targetSec: 25 * 60,
            ambient: 'brownNoise',
            phoneAway: false,
          });
          island.expand('study');
        } else if (kind === 'sleep') {
          island.startActivity('sleep', { label: 'Evening Wind-Down', targetSec: 45 * 60, mode: 'windDown' });
          island.expand('sleep');
        } else if (kind === 'detox') {
          island.startActivity('detox', { label: 'Phone-Free Shield', targetSec: 30 * 60 });
          island.expand('detox');
        }
      });
    });

    container.querySelectorAll('[data-scale-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.dataset.scaleField;
        const val = Number(btn.dataset.scaleVal);
        if ((field !== 'moodScore' && field !== 'energyScore') || !(val >= 1 && val <= 5)) return;
        store.updateToday({ [field]: val });
        bridge.triggerHaptic('light');
        const lbl = field === 'moodScore' ? `Mood: ${MOOD_LABELS[val]}` : `Energy: ${ENERGY_LABELS[val]}`;
        ctx.toast(lbl, 'Checked in gently.', field === 'moodScore' ? 'mind' : 'warm');
      });
    });

    container.querySelectorAll('[data-water-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.waterDelta);
        const cur = store.getTodayMetrics().waterGlasses || 0;
        const next = Math.max(0, Math.min(20, cur + delta));
        store.updateToday({ waterGlasses: next });
        bridge.triggerHaptic('light');
      });
    });

    container.querySelectorAll('[data-today-bool]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.todayBool;
        if (!['sunlightDone', 'phoneFreeMorning', 'workStoppedOnTime'].includes(key)) return;
        store.updateToday({ [key]: input.checked });
        bridge.triggerHaptic('light');
        if (input.checked) {
          const msg =
            key === 'sunlightDone'
              ? 'Daylight logged'
              : key === 'phoneFreeMorning'
                ? 'Morning protected'
                : 'Closed work on time';
          island.pulseToast(msg, 'Small steps build calm days.', key === 'phoneFreeMorning' ? 'detox' : 'warm');
        }
      });
    });

    const winForm = container.querySelector('[data-win-form]');
    const winInput = container.querySelector('#today-real-win-input');
    const winStatus = container.querySelector('[data-win-status]');
    if (winForm && winInput) {
      winForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = winInput.value.trim();
        store.updateToday({ reflection: { smallWin: text } });
        bridge.triggerHaptic('success');
        if (winStatus) winStatus.textContent = text ? 'Saved locally just now' : 'Cleared';
        island.pulseToast('Real win saved', text ? 'Proud of today’s quiet step.' : 'Updated.', 'warm');
      });
    }

    container.querySelector('[data-goto-detox]')?.addEventListener('click', () => ctx.navigate('detox'));
    container.querySelectorAll('[data-goto-rhythm]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate('rhythm'));
    });
    container.querySelector('[data-quick-surf]')?.addEventListener('click', () => {
      island.startActivity('detox', { label: '90s Urge Shield', targetSec: 90 });
      island.expand('detox');
    });
  }

  paintFull();
  cutoffTimer = window.setInterval(() => renderCutoffInto(container), 15000);
  unsubStore = store.subscribe((_s, reason) => {
    // Avoid nuking textarea focus while editing Today's Real Win
    const active = document.activeElement;
    if (active && active.id === 'today-real-win-input') {
      renderCutoffInto(container);
      return;
    }
    if (reason === 'reset' || reason === 'import' || reason === 'profile') {
      paintFull();
    } else {
      refreshSurgical();
    }
  });

  const unsubPerm = bridge.onPermissionState ? bridge.onPermissionState(() => {
    const active = document.activeElement;
    if (active && active.id === 'today-real-win-input') return;
    paintFull();
  }) : null;
  const unsubUsage = bridge.onUsageStats ? bridge.onUsageStats(() => {
    const active = document.activeElement;
    if (active && active.id === 'today-real-win-input') return;
    paintFull();
  }) : null;

  return () => {
    if (cutoffTimer) window.clearInterval(cutoffTimer);
    if (unsubStore) unsubStore();
    if (unsubPerm) unsubPerm();
    if (unsubUsage) unsubUsage();
  };
}
