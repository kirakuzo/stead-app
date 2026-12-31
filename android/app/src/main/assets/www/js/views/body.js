/**
 * Stead — Body View (Movement, Running & Sleep Sanctuary)
 * Two accessible tabs: Running & Movement (live Atomic Island mirror, pace calculator,
 * manual logger, mind-refresh delta) and Health & Sleep (evening hero, caffeine cutoff,
 * 4-4-6 breathing orb, wind-down checklist, 7-day Sleep Rhythm Arc, recovery logger).
 */

const MOVE_MODES = [
  { id: 'run', label: 'Outdoor Run', defaultLabel: 'Easy Outdoor Run', needsKm: true },
  { id: 'walk', label: 'Brisk Walk', defaultLabel: 'Unplugged Brisk Walk', needsKm: true },
  { id: 'stretch', label: 'Indoor Stretch', defaultLabel: 'Full-Body Stretch', needsKm: false },
  { id: 'strength', label: 'Strength Circuit', defaultLabel: 'Bodyweight Strength', needsKm: false },
];

const WIND_DOWN_ITEMS = [
  { id: 'dim-lights', label: 'Dim overhead lights to soft warm lamps' },
  { id: 'phone-outside', label: 'Place phone on a charger outside the bedroom' },
  { id: 'herbal-tea', label: 'Warm water or caffeine-free herbal tea' },
  { id: 'stretch', label: 'Five-minute gentle neck, hip, and calf stretch' },
  { id: 'read-paper', label: 'Read ten real pages of a paper book' },
];

const MOOD_REFRESH = ['', 'Heavy', 'Slightly tired', 'Clearer', 'Refreshed', 'Alive & calm'];

const ICONS = {
  run: '<svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="4.5" r="1.8"/><path d="M9.5 21l2.2-5.4 3.3 2.1V21M6 12.5l3.3-3.2 4.2 1.2 2.5 2.5H19M11.7 15.6l1.8-5.1"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11z"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg>',
};

function defaultEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function parseTimeToMins(hhmm, fallback = 405) {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return fallback;
  return ((h % 24) + 24) % 24 * 60 + Math.min(59, Math.max(0, m));
}

function minsToClock12(totalMins) {
  const norm = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function computeCaffeineCutoff(wakeTime, bedtime, windowHrs) {
  const wakeMin = parseTimeToMins(wakeTime, 6 * 60 + 45);
  const bedMin = parseTimeToMins(bedtime, 22 * 60 + 45);
  // Show both biological wake-anchor (wake + windowHrs) and bedtime-safe buffer (bedtime - windowHrs)
  const wakeRuleMin = wakeMin + windowHrs * 60;
  const bedRuleMin = bedMin - windowHrs * 60;
  const recommendedMin = Math.min(wakeRuleMin, bedRuleMin < wakeMin ? bedRuleMin + 1440 : bedRuleMin);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const normCutoff = ((recommendedMin % 1440) + 1440) % 1440;
  const pastCutoff = nowMin >= normCutoff;
  return {
    cutoffLabel: minsToClock12(normCutoff),
    wakeRuleLabel: minsToClock12(wakeRuleMin),
    bedRuleLabel: minsToClock12(bedRuleMin),
    pastCutoff,
  };
}

function computeRecoveryScore(sleepHrs, targetHrs, quality, energy) {
  const durPart = Math.min(1, (Number(sleepHrs) || 0) / Math.max(5, Number(targetHrs) || 8)) * 50;
  const qualPart = ((Number(quality) || 3) / 5) * 30;
  const energyPart = ((Number(energy) || 3) / 5) * 20;
  return Math.round(Math.min(100, Math.max(0, durPart + qualPart + energyPart)));
}

function formatPace(distKm, durMins) {
  const km = Number(distKm) || 0;
  const mins = Number(durMins) || 0;
  if (km <= 0 || mins <= 0) return { perKm: '—', perMi: '—', kmh: '—' };
  const pKm = mins / km;
  const pMi = pKm * 1.60934;
  const fmt = (val) => {
    const whole = Math.floor(val);
    let sec = Math.round((val - whole) * 60);
    if (sec === 60) return `${whole + 1}:00`;
    return `${whole}:${String(sec).padStart(2, '0')}`;
  };
  return {
    perKm: `${fmt(pKm)} /km`,
    perMi: `${fmt(pMi)} /mi`,
    kmh: `${(km / (mins / 60)).toFixed(1)} km/h`,
  };
}

export function render(container, ctx) {
  const esc = ctx.escapeHtml || defaultEsc;
  const { store, island, charts, audio, bridge } = ctx;

  let activeTab = 'move';
  let selectedMode = 'run';
  let targetKm = store.getState().profile.dailyGoals.runKm || 4.0;
  let calcKm = 4.0;
  let calcMins = 26;
  let logMoodAfter = 4;
  let morningQuality = store.getTodayMetrics().sleepQuality || 4;
  let morningEnergy = store.getTodayMetrics().energyScore || 4;

  // Breathing 4-4-6 state
  let breathRunning = false;
  let breathTimer = null;
  let breathStepIdx = 0;
  let breathCycles = 0;
  const BREATH_PHASES = [
    { key: 'inhale', label: 'Inhale gently', secs: 4, chime: 'breatheIn' },
    { key: 'hold', label: 'Hold softly', secs: 4, chime: null },
    { key: 'exhale', label: 'Exhale slowly', secs: 6, chime: 'breatheOut' },
  ];
  let breathSecLeft = 0;

  let unsubStore = null;
  let unsubIsland = null;

  function stopBreathing(updateDom = true) {
    breathRunning = false;
    if (breathTimer) {
      window.clearInterval(breathTimer);
      breathTimer = null;
    }
    if (updateDom) {
      const orb = container.querySelector('[data-breath-orb]');
      const lbl = container.querySelector('[data-breath-label]');
      const btn = container.querySelector('[data-breath-toggle]');
      if (orb) {
        orb.dataset.phase = 'ready';
        orb.textContent = '4 · 4 · 6';
      }
      if (lbl) lbl.textContent = breathCycles > 0 ? `${breathCycles} calm cycle${breathCycles === 1 ? '' : 's'} completed` : 'Tap start when you are ready to slow down.';
      if (btn) btn.textContent = 'Start 4-4-6 Breathing';
    }
  }

  function advanceBreathPhase() {
    const phase = BREATH_PHASES[breathStepIdx];
    breathSecLeft = phase.secs;
    const orb = container.querySelector('[data-breath-orb]');
    const lbl = container.querySelector('[data-breath-label]');
    if (orb) {
      orb.dataset.phase = phase.key;
      orb.textContent = String(breathSecLeft);
    }
    if (lbl) lbl.textContent = `${phase.label} · ${phase.secs}s`;
    if (phase.chime) {
      audio.playChime(phase.chime);
      bridge.triggerHaptic('breathe');
    }
  }

  function toggleBreathing() {
    if (breathRunning) {
      stopBreathing(true);
      return;
    }
    breathRunning = true;
    const btn = container.querySelector('[data-breath-toggle]');
    if (btn) btn.textContent = 'Stop Breathing';
    breathStepIdx = 0;
    advanceBreathPhase();
    breathTimer = window.setInterval(() => {
      breathSecLeft -= 1;
      const orb = container.querySelector('[data-breath-orb]');
      if (breathSecLeft > 0) {
        if (orb) orb.textContent = String(breathSecLeft);
        return;
      }
      breathStepIdx = (breathStepIdx + 1) % BREATH_PHASES.length;
      if (breathStepIdx === 0) breathCycles += 1;
      advanceBreathPhase();
    }, 1000);
  }

  function getActiveRun() {
    const snap = island.getSnapshot ? island.getSnapshot() : { activities: [] };
    return (snap.activities || []).find((a) => a.type === 'run') || null;
  }

  function updateLiveRunBanner() {
    const slot = container.querySelector('[data-live-run-slot]');
    if (!slot) return;
    const run = getActiveRun();
    if (!run) {
      slot.hidden = true;
      slot.innerHTML = '';
      return;
    }
    slot.hidden = false;
    const paused = run.status === 'paused';
    slot.innerHTML = `<article class="card stack" data-pillar="move" aria-label="Active workout summary">
      <div class="split-row">
        <div class="cluster">
          <span class="badge" data-pillar="move">${paused ? 'Paused' : 'Live Movement'}</span>
          <h3>${esc(run.label)}</h3>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-run-open-island>Open Atomic Island</button>
      </div>
      <div class="telemetry-grid">
        <div class="telemetry-cell"><span class="telemetry-val">${formatClock(run.elapsedSec)}</span><span class="telemetry-key">Elapsed</span></div>
        <div class="telemetry-cell"><span class="telemetry-val">${Number(run.distanceKm || 0).toFixed(2)} km</span><span class="telemetry-key">Distance</span></div>
        <div class="telemetry-cell"><span class="telemetry-val">${esc(run.pace || '—')}</span><span class="telemetry-key">Pace</span></div>
        <div class="telemetry-cell"><span class="telemetry-val">${esc(run.steps || 0)}</span><span class="telemetry-key">Steps</span></div>
        <div class="telemetry-cell"><span class="telemetry-val">${esc(run.laps || 0)}</span><span class="telemetry-key">Laps</span></div>
      </div>
      <div class="cluster">
        <button type="button" class="btn btn-secondary btn-sm" data-run-toggle>${paused ? 'Resume' : 'Pause'}</button>
        <button type="button" class="btn btn-secondary btn-sm" data-run-lap>Mark Lap</button>
        <button type="button" class="btn btn-primary btn-sm" data-run-finish>Finish &amp; Log</button>
      </div>
    </article>`;

    slot.querySelector('[data-run-open-island]')?.addEventListener('click', () => island.expand('run'));
    slot.querySelector('[data-run-toggle]')?.addEventListener('click', () => island.toggleActivity('run'));
    slot.querySelector('[data-run-lap]')?.addEventListener('click', () => {
      island.lapRun();
      bridge.triggerHaptic('light');
    });
    slot.querySelector('[data-run-finish]')?.addEventListener('click', () => {
      island.stopActivity('run', { log: true });
      bridge.triggerHaptic('success');
    });
  }

  function paint() {
    const state = store.getState();
    const profile = state.profile;
    const today = store.getTodayMetrics();
    const keys7 = store.getLastNDaysKeys(7);
    const labels7 = keys7.map((k) => new Date(`${k}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' }));
    const runKm7 = keys7.map((k) => store.getDay(k).runKm || 0);
    const sleepArcDays = keys7.map((k) => {
      const d = store.getDay(k);
      return {
        label: new Date(`${k}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' }),
        hrs: d.sleepHrs || 0,
        quality: d.sleepQuality || 0,
      };
    });

    const pace = formatPace(calcKm, calcMins);
    const cutoff = computeCaffeineCutoff(profile.wakeTime, profile.bedtime, profile.caffeineWindowHrs || 9);
    const recovery = computeRecoveryScore(
      today.sleepHrs || profile.dailyGoals.sleepHrs,
      profile.dailyGoals.sleepHrs,
      today.sleepQuality || 4,
      today.energyScore || 4
    );
    const windDone = new Set(today.checklists?.windDown || []);

    const modeObj = MOVE_MODES.find((m) => m.id === selectedMode) || MOVE_MODES[0];

    container.innerHTML = `<div class="view-stack view-enter">
      <header class="view-header">
        <div class="view-header-copy">
          <span class="eyebrow">Body &amp; Rest</span>
          <h1 tabindex="-1">Movement &amp; Sleep</h1>
          <p class="lede">Move to feel alive in your own body. Sleep deeply so tomorrow feels effortless.</p>
        </div>
      </header>

      <div class="tabs">
        <div class="tablist" role="tablist" aria-label="Body sections">
          <button type="button" class="tab" id="tab-move" role="tab" data-pillar="move" data-tab="move" aria-selected="${activeTab === 'move'}" aria-controls="panel-move">
            ${ICONS.run}<span>Running &amp; Movement</span>
          </button>
          <button type="button" class="tab" id="tab-sleep" role="tab" data-pillar="sleep" data-tab="sleep" aria-selected="${activeTab === 'sleep'}" aria-controls="panel-sleep">
            ${ICONS.moon}<span>Health &amp; Sleep</span>
          </button>
        </div>

        <!-- PANEL 1: Running & Movement -->
        <div id="panel-move" class="tabpanel stack-lg" role="tabpanel" aria-labelledby="tab-move" ${activeTab === 'move' ? '' : 'hidden'}>
          <div data-live-run-slot hidden></div>

          <section class="card stack" data-pillar="move" aria-labelledby="move-launch-title">
            <div class="split-row">
              <div>
                <h2 id="move-launch-title">Start a Session</h2>
                <p class="small muted">Launches live distance, pace, laps, and step sync in your floating Atomic Island.</p>
              </div>
              <span class="badge" data-pillar="move">Today: ${Number(today.runKm).toFixed(1)} km</span>
            </div>

            <div class="chip-group" role="group" aria-label="Movement mode">
              ${MOVE_MODES.map(
                (m) => `<button type="button" class="chip" data-move-mode="${m.id}" aria-pressed="${selectedMode === m.id}">${m.label}</button>`
              ).join('')}
            </div>

            <div class="split-row">
              <div class="field" style="flex:1;min-inline-size:200px" data-target-km-wrap ${modeObj.needsKm ? '' : 'hidden'}>
                <label class="field-label" for="move-target-km">
                  <span>Target distance</span>
                  <span class="mono" data-target-km-lbl>${Number(targetKm).toFixed(1)} km</span>
                </label>
                <input id="move-target-km" class="range" type="range" min="1" max="21" step="0.5" value="${esc(targetKm)}" data-pillar="move">
              </div>
              <button type="button" class="btn btn-primary" data-launch-move>${ICONS.play}<span>Start ${esc(modeObj.label)}</span></button>
            </div>
          </section>

          <div class="grid grid-2">
            <!-- Distance & Pace Calculator -->
            <section class="card stack" aria-labelledby="pace-calc-title">
              <h2 id="pace-calc-title" style="font-size:var(--text-xl)">Target Distance &amp; Pace</h2>
              <p class="small muted">Plan a conversational pace — the easiest habit to repeat tomorrow.</p>
              <div class="grid grid-2">
                <div class="field">
                  <label class="field-label" for="calc-km">Distance (km)</label>
                  <input id="calc-km" class="input mono" type="number" min="0.5" max="100" step="0.5" value="${esc(calcKm)}">
                </div>
                <div class="field">
                  <label class="field-label" for="calc-mins">Duration (min)</label>
                  <input id="calc-mins" class="input mono" type="number" min="5" max="600" step="1" value="${esc(calcMins)}">
                </div>
              </div>
              <div class="telemetry-grid">
                <div class="telemetry-cell"><span class="telemetry-val" data-pace-km>${pace.perKm}</span><span class="telemetry-key">Per km</span></div>
                <div class="telemetry-cell"><span class="telemetry-val" data-pace-mi>${pace.perMi}</span><span class="telemetry-key">Per mile</span></div>
                <div class="telemetry-cell"><span class="telemetry-val" data-pace-kmh>${pace.kmh}</span><span class="telemetry-key">Avg speed</span></div>
              </div>
            </section>

            <!-- Manual Run Logger + Post-Run Mind Refresh -->
            <section class="card stack" data-pillar="move" aria-labelledby="manual-run-title">
              <h2 id="manual-run-title" style="font-size:var(--text-xl)">Log Movement &amp; Mind Delta</h2>
              <form class="stack-sm" data-run-log-form>
                <div class="grid grid-2">
                  <div class="field">
                    <label class="field-label" for="log-run-km">Distance (km)</label>
                    <input id="log-run-km" class="input mono" type="number" min="0" max="100" step="0.1" value="3.0" required>
                  </div>
                  <div class="field">
                    <label class="field-label" for="log-run-mins">Minutes</label>
                    <input id="log-run-mins" class="input mono" type="number" min="1" max="600" step="1" value="22" required>
                  </div>
                </div>
                <div class="field">
                  <label class="field-label" for="log-run-label">Session note</label>
                  <input id="log-run-label" class="input" type="text" maxlength="60" value="Easy Loop" placeholder="e.g., Park jog without headphones">
                </div>
                <div class="stack-sm" style="margin-block-start:4px">
                  <div class="split-row">
                    <span class="small" style="font-weight:600">How refreshed does your mind feel?</span>
                    <span class="xs muted" data-refresh-lbl>${logMoodAfter}/5 · ${MOOD_REFRESH[logMoodAfter]}</span>
                  </div>
                  <div class="scale-picker" role="group" aria-label="Post-run mind refresh score">
                    ${[1, 2, 3, 4, 5]
                      .map((n) => `<button type="button" class="scale-btn" data-run-mood="${n}" aria-pressed="${logMoodAfter === n}">${n}</button>`)
                      .join('')}
                  </div>
                </div>
                <button type="submit" class="btn btn-primary w-full" style="margin-block-start:8px">Log Workout</button>
              </form>
            </section>
          </div>

          <section class="card stack" aria-labelledby="weekly-run-title">
            <div class="section-head">
              <h2 id="weekly-run-title">Weekly Distance</h2>
              <span class="xs muted">Daily goal dashed at ${Number(profile.dailyGoals.runKm).toFixed(1)} km</span>
            </div>
            <div class="chart-frame">
              ${charts.renderWeeklyBars(labels7, runKm7, null, {
                labelA: 'Distance',
                colorA: 'var(--color-move)',
                unit: ' km',
                height: 220,
                target: profile.dailyGoals.runKm,
                ariaLabel: '7-day running and movement distance in kilometers',
              })}
            </div>
          </section>
        </div>

        <!-- PANEL 2: Health & Sleep -->
        <div id="panel-sleep" class="tabpanel stack-lg" role="tabpanel" aria-labelledby="tab-sleep" ${activeTab === 'sleep' ? '' : 'hidden'}>
          <section class="hero-banner hero-reverse" aria-labelledby="sleep-hero-title">
            <div class="hero-media">
              <img src="./assets/evening-rest.png" alt="Serene dusk horizon illuminated by a warm amber bedside lamp beside a book and ceramic teacup">
            </div>
            <div class="hero-content">
              <span class="eyebrow">Health &amp; Sleep Sanctuary</span>
              <h2 id="sleep-hero-title" style="font-size:var(--text-2xl)">Protect tomorrow’s calm tonight.</h2>
              <div class="grid grid-3" style="gap:var(--space-2)">
                <div class="field">
                  <label class="field-label xs" for="sleep-wake">Wake time</label>
                  <input id="sleep-wake" class="input mono" type="time" value="${esc(profile.wakeTime)}">
                </div>
                <div class="field">
                  <label class="field-label xs" for="sleep-bed">Bedtime</label>
                  <input id="sleep-bed" class="input mono" type="time" value="${esc(profile.bedtime)}">
                </div>
                <div class="field">
                  <label class="field-label xs" for="sleep-goal">Target hrs</label>
                  <input id="sleep-goal" class="input mono" type="number" min="5" max="11" step="0.5" value="${esc(profile.dailyGoals.sleepHrs)}">
                </div>
              </div>
              <div class="hero-cutoff-bar" data-pillar="sleep" style="background:var(--color-sleep-soft);color:var(--color-sleep-ink)">
                <div class="stack-sm" style="gap:2px;flex:1;min-inline-size:170px">
                  <span class="xs" style="font-weight:600;text-transform:uppercase;letter-spacing:0.03em">Caffeine Cutoff (${esc(profile.caffeineWindowHrs || 9)}h rule)</span>
                  <span class="small" data-caff-note>${cutoff.pastCutoff ? 'Switch to water or herbal tea now for deeper sleep.' : `Stop coffee & energy drinks by ${cutoff.cutoffLabel}.`}</span>
                </div>
                <div class="hero-cutoff-time" style="color:var(--color-sleep-ink)" data-caff-time>${cutoff.cutoffLabel}</div>
              </div>
              <div class="cluster">
                <button type="button" class="chip" data-pillar="sleep" data-caff-win="9" aria-pressed="${(profile.caffeineWindowHrs || 9) === 9}">9h window</button>
                <button type="button" class="chip" data-pillar="sleep" data-caff-win="10" aria-pressed="${profile.caffeineWindowHrs === 10}">10h window (sensitive)</button>
              </div>
            </div>
          </section>

          <div class="grid grid-2">
            <!-- 4-4-6 Breathing Orb -->
            <section class="sanctuary-breath-card" aria-labelledby="breath-title">
              <h2 id="breath-title" style="font-size:var(--text-xl)">4-4-6 Evening Breathing</h2>
              <div class="breathing-stage">
                <div class="breathing-orb" data-breath-orb data-phase="ready" aria-live="polite">4 · 4 · 6</div>
                <div class="breathing-phase-label" data-breath-label>Tap start when you are ready to slow down.</div>
              </div>
              <div class="cluster" style="justify-content:center">
                <button type="button" class="btn btn-primary" data-pillar="sleep" data-breath-toggle>${breathRunning ? 'Stop Breathing' : 'Start 4-4-6 Breathing'}</button>
                <button type="button" class="btn btn-secondary" data-launch-sleep>Launch Sleep Island</button>
              </div>
            </section>

            <!-- Wind-Down Checklist -->
            <section class="card stack" data-pillar="sleep" aria-labelledby="winddown-title">
              <div class="split-row">
                <h2 id="winddown-title" style="font-size:var(--text-xl)">Evening Wind-Down</h2>
                <span class="badge" data-pillar="sleep" data-wind-count>${windDone.size}/${WIND_DOWN_ITEMS.length}</span>
              </div>
              <p class="small muted">Low-effort cues tell your nervous system the workday is genuinely finished.</p>
              <div class="stack-sm">
                ${WIND_DOWN_ITEMS.map(
                  (item) => `<label class="check-row" data-pillar="sleep">
                    <input type="checkbox" data-wind-id="${item.id}" ${windDone.has(item.id) ? 'checked' : ''}>
                    <span class="check-label small">${esc(item.label)}</span>
                  </label>`
                ).join('')}
              </div>
            </section>
          </div>

          <div class="grid grid-asymmetric">
            <section class="card stack" aria-labelledby="sleep-arc-title">
              <h2 id="sleep-arc-title">7-Day Sleep Rhythm Arc</h2>
              <div class="chart-frame">${charts.renderSleepArc(sleepArcDays, profile.dailyGoals.sleepHrs)}</div>
            </section>

            <section class="card stack" data-pillar="sleep" aria-labelledby="recovery-title">
              <div class="split-row">
                <h2 id="recovery-title">Morning Check-In</h2>
                <span class="badge" data-pillar="sleep" data-recovery-badge>Recovery ${recovery}/100</span>
              </div>
              <form class="stack-sm" data-sleep-log-form>
                <div class="field">
                  <label class="field-label" for="log-sleep-hrs">Hours slept last night</label>
                  <input id="log-sleep-hrs" class="input mono" type="number" min="1" max="16" step="0.1" value="${esc(today.sleepHrs || profile.dailyGoals.sleepHrs)}" required>
                </div>
                <div class="stack-sm">
                  <span class="small" style="font-weight:600">Sleep quality (1–5)</span>
                  <div class="scale-picker" role="group" aria-label="Sleep quality score">
                    ${[1, 2, 3, 4, 5]
                      .map((n) => `<button type="button" class="scale-btn" data-sq="${n}" aria-pressed="${morningQuality === n}">${n}</button>`)
                      .join('')}
                  </div>
                </div>
                <div class="stack-sm">
                  <span class="small" style="font-weight:600">Morning energy (1–5)</span>
                  <div class="scale-picker" role="group" aria-label="Morning energy score">
                    ${[1, 2, 3, 4, 5]
                      .map((n) => `<button type="button" class="scale-btn" data-me="${n}" aria-pressed="${morningEnergy === n}">${n}</button>`)
                      .join('')}
                  </div>
                </div>
                <button type="submit" class="btn btn-primary w-full" style="margin-block-start:8px">Save Sleep Check-In</button>
              </form>
            </section>
          </div>
        </div>
      </div>
    </div>`;

    bindEvents();
    updateLiveRunBanner();
  }

  function switchTab(nextTab) {
    if (nextTab === activeTab) return;
    activeTab = nextTab;
    if (activeTab !== 'sleep') stopBreathing(false);
    paint();
    container.querySelector(`[data-tab="${activeTab}"]`)?.focus();
  }

  function bindEvents() {
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => {
        const next = tab.dataset.tab;
        if (next !== activeTab) {
          activeTab = next;
          if (activeTab !== 'sleep') stopBreathing(false);
          paint();
        }
      });
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          const nextTab = tabs[(idx + dir + tabs.length) % tabs.length];
          switchTab(nextTab.dataset.tab);
        } else if (e.key === 'Home') {
          e.preventDefault();
          switchTab(tabs[0].dataset.tab);
        } else if (e.key === 'End') {
          e.preventDefault();
          switchTab(tabs[tabs.length - 1].dataset.tab);
        }
      });
    });

    container.querySelectorAll('[data-move-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedMode = btn.dataset.moveMode;
        const m = MOVE_MODES.find((x) => x.id === selectedMode) || MOVE_MODES[0];
        container.querySelectorAll('[data-move-mode]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
        const wrap = container.querySelector('[data-target-km-wrap]');
        if (wrap) wrap.hidden = !m.needsKm;
        const lBtn = container.querySelector('[data-launch-move] span');
        if (lBtn) lBtn.textContent = `Start ${m.label}`;
      });
    });

    container.querySelector('#move-target-km')?.addEventListener('input', (e) => {
      targetKm = Number(e.target.value);
      const lbl = container.querySelector('[data-target-km-lbl]');
      if (lbl) lbl.textContent = `${targetKm.toFixed(1)} km`;
    });

    container.querySelector('[data-launch-move]')?.addEventListener('click', () => {
      const m = MOVE_MODES.find((x) => x.id === selectedMode) || MOVE_MODES[0];
      island.startActivity('run', {
        label: m.defaultLabel,
        targetKm: m.needsKm ? targetKm : 0,
        mode: m.id,
      });
      island.expand('run');
      bridge.triggerHaptic('medium');
    });

    const recalcPace = () => {
      calcKm = Number(container.querySelector('#calc-km')?.value) || 0;
      calcMins = Number(container.querySelector('#calc-mins')?.value) || 0;
      const p = formatPace(calcKm, calcMins);
      const pk = container.querySelector('[data-pace-km]');
      const pm = container.querySelector('[data-pace-mi]');
      const ps = container.querySelector('[data-pace-kmh]');
      if (pk) pk.textContent = p.perKm;
      if (pm) pm.textContent = p.perMi;
      if (ps) ps.textContent = p.kmh;
    };
    container.querySelector('#calc-km')?.addEventListener('input', recalcPace);
    container.querySelector('#calc-mins')?.addEventListener('input', recalcPace);

    container.querySelectorAll('[data-run-mood]').forEach((btn) => {
      btn.addEventListener('click', () => {
        logMoodAfter = Number(btn.dataset.runMood);
        container.querySelectorAll('[data-run-mood]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
        const lbl = container.querySelector('[data-refresh-lbl]');
        if (lbl) lbl.textContent = `${logMoodAfter}/5 · ${MOOD_REFRESH[logMoodAfter]}`;
      });
    });

    container.querySelector('[data-run-log-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const km = Math.max(0, Number(container.querySelector('#log-run-km')?.value) || 0);
      const mins = Math.max(1, Number(container.querySelector('#log-run-mins')?.value) || 1);
      const label = container.querySelector('#log-run-label')?.value.trim() || 'Movement Session';
      const paceStr = km > 0 ? formatPace(km, mins).perKm : '';
      store.logSession({
        type: 'run',
        label,
        durationSec: mins * 60,
        meta: { distanceKm: km, pace: paceStr, moodAfter: logMoodAfter, manual: true },
      });
      bridge.triggerHaptic('success');
      island.pulseToast('Movement logged', `${km.toFixed(1)} km · Mind ${MOOD_REFRESH[logMoodAfter]}`, 'move');
    });

    // Sleep schedule & caffeine inputs
    const syncSleepProfile = () => {
      const wake = container.querySelector('#sleep-wake')?.value || '06:45';
      const bed = container.querySelector('#sleep-bed')?.value || '22:45';
      const goal = Math.max(5, Math.min(11, Number(container.querySelector('#sleep-goal')?.value) || 8));
      store.updateProfile({ wakeTime: wake, bedtime: bed, dailyGoals: { sleepHrs: goal } });
      const win = store.getState().profile.caffeineWindowHrs || 9;
      const c = computeCaffeineCutoff(wake, bed, win);
      const ct = container.querySelector('[data-caff-time]');
      const cn = container.querySelector('[data-caff-note]');
      if (ct) ct.textContent = c.cutoffLabel;
      if (cn) cn.textContent = c.pastCutoff ? 'Switch to water or herbal tea now for deeper sleep.' : `Stop coffee & energy drinks by ${c.cutoffLabel}.`;
    };
    container.querySelector('#sleep-wake')?.addEventListener('change', syncSleepProfile);
    container.querySelector('#sleep-bed')?.addEventListener('change', syncSleepProfile);
    container.querySelector('#sleep-goal')?.addEventListener('change', syncSleepProfile);

    container.querySelectorAll('[data-caff-win]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const win = Number(btn.dataset.caffWin);
        store.updateProfile({ caffeineWindowHrs: win });
        paint();
      });
    });

    container.querySelector('[data-breath-toggle]')?.addEventListener('click', toggleBreathing);
    container.querySelector('[data-launch-sleep]')?.addEventListener('click', () => {
      island.startActivity('sleep', { label: 'Evening Wind-Down', targetSec: 45 * 60, mode: 'windDown' });
      island.expand('sleep');
      bridge.triggerHaptic('light');
    });

    container.querySelectorAll('[data-wind-id]').forEach((input) => {
      input.addEventListener('change', () => {
        store.toggleChecklistItem('windDown', input.dataset.windId);
        bridge.triggerHaptic('light');
        const size = (store.getTodayMetrics().checklists?.windDown || []).length;
        const badge = container.querySelector('[data-wind-count]');
        if (badge) badge.textContent = `${size}/${WIND_DOWN_ITEMS.length}`;
      });
    });

    container.querySelectorAll('[data-sq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        morningQuality = Number(btn.dataset.sq);
        container.querySelectorAll('[data-sq]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
      });
    });
    container.querySelectorAll('[data-me]').forEach((btn) => {
      btn.addEventListener('click', () => {
        morningEnergy = Number(btn.dataset.me);
        container.querySelectorAll('[data-me]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
      });
    });

    container.querySelector('[data-sleep-log-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const hrs = Math.max(1, Math.min(16, Number(container.querySelector('#log-sleep-hrs')?.value) || 8));
      store.logSession({
        type: 'sleep',
        label: 'Overnight Rest',
        durationSec: Math.round(hrs * 3600),
        meta: { quality: morningQuality, morningEnergy },
      });
      bridge.triggerHaptic('success');
      island.pulseToast(`${hrs.toFixed(1)}h rest logged`, `Quality ${morningQuality}/5 · Energy ${morningEnergy}/5`, 'sleep');
      paint();
    });
  }

  paint();

  unsubIsland = island.subscribe(() => {
    if (activeTab === 'move') updateLiveRunBanner();
  });

  unsubStore = store.subscribe((_s, reason) => {
    if (reason === 'reset' || reason === 'import' || reason === 'session') {
      if (!breathRunning) paint();
    }
  });

  return () => {
    stopBreathing(false);
    if (unsubIsland) unsubIsland();
    if (unsubStore) unsubStore();
  };
}
