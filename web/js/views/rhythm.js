/**
 * Stead — Rhythm & Settings View
 * Interactive 24-hour Work-to-Live Balance Wheel, 3-step Evening Reflection Wizard,
 * Weekly Better-Than-Yesterday summary (copy/print), OriginOS 6 Atomic Island &
 * Android 16 native controls, APK download banner, and local JSON backup/restore.
 */

const REFLECTION_STEPS = [
  {
    key: 'learned',
    title: 'What genuine skill or insight stayed with you today?',
    hint: 'Even one honest sentence anchors real growth better than chasing ten new feeds.',
    placeholder: 'e.g., Pausing my tabs before writing made one clean hour feel like three.',
  },
  {
    key: 'bodyFelt',
    title: 'How did your body and brain feel today?',
    hint: 'Notice without judgment — energy, tension, eyes, legs, mood.',
    placeholder: 'e.g., Shoulders felt looser after stepping outside without headphones.',
  },
  {
    key: 'smallWin',
    title: 'One small win better than yesterday',
    hint: 'No perfectionism. Small repeatable wins compound quietly.',
    placeholder: 'e.g., Put my phone across the room and stopped work on time.',
  },
];

function defaultEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseTimeHours(hhmm, fallback = 6.75) {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return fallback;
  return h + m / 60;
}

function fmtHour24(hr) {
  const norm = ((Math.round(hr) % 24) + 24) % 24;
  return `${String(norm).padStart(2, '0')}:00`;
}

function computeBalancePillars(profile, moveReserveHrs = 1.0) {
  const wake = parseTimeHours(profile.wakeTime, 6.75);
  const bed = parseTimeHours(profile.bedtime, 22.75);
  let awake = bed - wake;
  if (awake <= 0) awake += 24;
  const restore = Math.max(4, Math.min(12, 24 - awake));
  const workStart = Number(profile.workStartHour) || 9;
  const workStop = Number(profile.workStopHour) || 18;
  const focus = Math.max(1, Math.min(14, workStop - workStart));
  const move = Math.max(0.5, Math.min(3, moveReserveHrs));
  const live = Math.max(0, 24 - restore - focus - move);
  return { restore, focus, move, live };
}

function buildWeeklySummaryText(store) {
  const keys = store.getLastNDaysKeys(7);
  const days = keys.map((k) => store.getDay(k));
  const totalStudyMins = days.reduce((s, d) => s + (d.studyMins || 0), 0);
  const totalRunKm = days.reduce((s, d) => s + (d.runKm || 0), 0);
  const avgSleep = days.reduce((s, d) => s + (d.sleepHrs || 0), 0) / Math.max(1, days.length);
  const avgFree = days.reduce((s, d) => s + (d.phoneFreeHrs || 0), 0) / Math.max(1, days.length);
  const totalUrges = days.reduce((s, d) => s + (d.brainrotUrgesSurfed || 0), 0);
  const totalPages = days.reduce((s, d) => s + (d.pagesRead || 0), 0);
  const onTimeDays = days.filter((d) => d.workStoppedOnTime === true).length;
  const streak = store.getStreak();

  return [
    `STEAD · Weekly Better-Than-Yesterday Summary`,
    `${keys[0]} → ${keys[keys.length - 1]}`,
    `──────────────────────────────────────`,
    `Deep Study:        ${(totalStudyMins / 60).toFixed(1)} hrs (${totalStudyMins} min)`,
    `Movement / Run:    ${totalRunKm.toFixed(1)} km`,
    `Average Sleep:     ${avgSleep.toFixed(1)} hrs / night`,
    `Avg Phone-Free:    ${avgFree.toFixed(1)} hrs / day`,
    `Urges Surfed:      ${totalUrges} impulses passed`,
    `Knowledge Read:    ${totalPages} pages`,
    `Closed On Time:    ${onTimeDays} / 7 days`,
    `Steady Streak:     ${streak} day${streak === 1 ? '' : 's'}`,
    `──────────────────────────────────────`,
    `“Work to live, not live to work.”`,
  ].join('\n');
}

export function render(container, ctx) {
  const esc = ctx.escapeHtml || defaultEsc;
  const { store, island, charts, audio, bridge } = ctx;

  let reflectionStep = 0;
  let moveReserve = 1.0;
  let androidInfo = bridge.getAndroidInfo();
  let guideTimer = null;
  let liveTestResult = null;
  let originTestResult = null;
  let syncStatus = (store.getState().profile.sync?.syncKey ? 'connected' : 'offline');
  let syncMessage = '';
  let lastPairCode = '';
  let unsubPerm = null;
  let unsubStore = null;

  const PERM_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6l7-3z"/><path d="m9 12 2 2 4-4"/></svg>';
  const CLOCK_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

  function renderWheelArea() {
    const profile = store.getState().profile;
    const pillars = computeBalancePillars(profile, moveReserve);
    const now = new Date();
    const curHour = now.getHours() + now.getMinutes() / 60;

    const stage = container.querySelector('[data-wheel-svg]');
    if (stage) {
      stage.innerHTML = charts.renderBalanceWheel(pillars, profile.workStopHour, curHour, { hideLegend: true });
    }
    const stats = container.querySelector('[data-wheel-stats]');
    if (stats) {
      stats.innerHTML = `
        <div class="wheel-stat" data-pillar="sleep"><span class="cluster"><span class="dot" data-pillar="sleep"></span><span class="xs">Restore</span></span><span class="wheel-stat-hrs">${pillars.restore.toFixed(1)}h</span></div>
        <div class="wheel-stat" data-pillar="mind"><span class="cluster"><span class="dot" data-pillar="mind"></span><span class="xs">Work / Focus</span></span><span class="wheel-stat-hrs">${pillars.focus.toFixed(1)}h</span></div>
        <div class="wheel-stat" data-pillar="move"><span class="cluster"><span class="dot" data-pillar="move"></span><span class="xs">Move</span></span><span class="wheel-stat-hrs">${pillars.move.toFixed(1)}h</span></div>
        <div class="wheel-stat" data-pillar="warm"><span class="cluster"><span class="dot" data-pillar="warm"></span><span class="xs">Live</span></span><span class="wheel-stat-hrs">${pillars.live.toFixed(1)}h</span></div>
      `;
    }
  }

  function renderReflectionCard() {
    const slot = container.querySelector('[data-reflection-slot]');
    if (!slot) return;
    const ref = store.getTodayMetrics().reflection || { learned: '', bodyFelt: '', smallWin: '' };
    const stepObj = REFLECTION_STEPS[reflectionStep];
    const dots = REFLECTION_STEPS.map((s, idx) => {
      const done = Boolean(ref[s.key]) && idx !== reflectionStep;
      const cls = idx === reflectionStep ? 'step-dot is-current' : done ? 'step-dot is-done' : 'step-dot';
      return `<span class="${cls}" aria-hidden="true"></span>`;
    }).join('');

    slot.innerHTML = `<div class="split-row">
        <div>
          <h2 id="reflect-title" style="font-size:var(--text-xl)">Evening Reflection</h2>
          <span class="xs muted">Step ${reflectionStep + 1} of ${REFLECTION_STEPS.length}</span>
        </div>
        <div class="step-dots" role="status" aria-label="Reflection step ${reflectionStep + 1} of ${REFLECTION_STEPS.length}">${dots}</div>
      </div>
      <div class="field">
        <label class="field-label" for="ref-textarea">${esc(stepObj.title)}</label>
        <p class="field-hint">${esc(stepObj.hint)}</p>
        <textarea id="ref-textarea" class="textarea" rows="3" maxlength="600" placeholder="${esc(stepObj.placeholder)}">${esc(ref[stepObj.key] || '')}</textarea>
      </div>
      <div class="split-row">
        <button type="button" class="btn btn-secondary btn-sm" data-ref-prev ${reflectionStep === 0 ? 'disabled' : ''}>Back</button>
        <div class="cluster">
          <button type="button" class="btn btn-ghost btn-sm" data-ref-save>Save draft</button>
          ${
            reflectionStep < REFLECTION_STEPS.length - 1
              ? `<button type="button" class="btn btn-primary btn-sm" data-pillar="mind" data-ref-next>Next Step</button>`
              : `<button type="button" class="btn btn-primary btn-sm" data-pillar="warm" data-ref-finish>Complete Reflection</button>`
          }
        </div>
      </div>`;

    const textarea = slot.querySelector('#ref-textarea');
    const persistCurrent = () => {
      const val = textarea?.value.trim() || '';
      store.updateToday({ reflection: { [stepObj.key]: val } });
    };

    slot.querySelector('[data-ref-prev]')?.addEventListener('click', () => {
      persistCurrent();
      reflectionStep = Math.max(0, reflectionStep - 1);
      renderReflectionCard();
    });
    slot.querySelector('[data-ref-save]')?.addEventListener('click', () => {
      persistCurrent();
      bridge.triggerHaptic('light');
      ctx.toast('Reflection saved', 'Stored privately on this device.', 'mind');
    });
    slot.querySelector('[data-ref-next]')?.addEventListener('click', () => {
      persistCurrent();
      reflectionStep = Math.min(REFLECTION_STEPS.length - 1, reflectionStep + 1);
      renderReflectionCard();
    });
    slot.querySelector('[data-ref-finish]')?.addEventListener('click', () => {
      persistCurrent();
      bridge.triggerHaptic('success');
      island.pulseToast('Evening closed gently', 'Tomorrow meets a rested mind.', 'sleep');
      renderReflectionCard();
    });
  }

  function formatSyncedTime(iso) {
    if (!iso) return 'Not synced yet';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Not synced yet';
    try {
      return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return d.toISOString();
    }
  }

  function renderAndroidSection() {
    const slot = container.querySelector('[data-android-slot]');
    if (!slot) return;
    androidInfo = bridge.getAndroidInfo();
    const isNative = androidInfo.isAndroid;
    const profile = store.getState().profile;
    const health = bridge.getPermissionHealth
      ? bridge.getPermissionHealth(androidInfo)
      : { score: 0, total: 8, criticalMissing: 0, items: [] };
    const pct = Math.round((health.score / Math.max(1, health.total)) * 100);
    const ic = island.getConfig ? island.getConfig() : (profile.islandConfig || {
      yOffsetDp: 0,
      cameraGapDp: 38,
      widthScale: 1.0,
      idlePillEnabled: true,
      brainrotNudge: true,
      liveUpdateEnabled: true,
      islandMode: 'auto',
      originIslandTemplate: 'auto',
    });
    const islandMode = ic.islandMode || 'auto';
    const originTpl = ic.originIslandTemplate || 'auto';
    const resolvedMode = islandMode === 'auto' ? (androidInfo.isVivo ? 'origin' : 'liveupdate') : islandMode;
    const showsOriginControls = resolvedMode === 'origin' || resolvedMode === 'both';
    const showsOverlayControls = resolvedMode === 'overlay' || resolvedMode === 'both';
    const modeLabelMap = {
      auto: androidInfo.isVivo ? 'Auto (Origin Island)' : 'Auto (Live Update)',
      origin: 'Origin Island Sync',
      liveupdate: 'Android 16 Live Update',
      overlay: 'Custom Overlay',
      both: 'Origin + Overlay',
    };
    const modeHintMap = {
      auto: androidInfo.isVivo
        ? 'On Vivo/iQOO OriginOS 6, Auto syncs directly with your built-in Origin Island around the camera cutout with no duplicate floating window below it.'
        : 'Uses Android 16 promoted Live Updates in your status bar without a floating duplicate window.',
      origin: 'Drives Vivo OriginOS 6 built-in Origin Island directly around the front camera lens (SuperX scene TRAIN). Duplicate floating overlay is automatically hidden.',
      liveupdate: 'Posts a promoted Android 16 Live Update progress capsule in the status bar and lock screen.',
      overlay: 'Draws Stead’s own capsule directly over the camera cutout using zero status-bar insets (setFitInsetsTypes(0)). Adjust Y Offset if needed.',
      both: 'Runs Vivo Origin Island sync and Stead’s custom punch-hole overlay together. Turn back to Origin Island Sync once you compare.',
    };
    const alarms = profile.alarms || { workStopEnabled: true, bedtimeEnabled: true, morningEnabled: true };
    const syncCfg = profile.sync || { serverUrl: '', syncKey: '', deviceName: 'Stead Device', lastSyncedAt: null };
    const today = store.getTodayMetrics();

    const defaultUrlHint = typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin) && !window.location.origin.includes('appassets')
      ? window.location.origin
      : 'http://192.168.1.10:8080';

    slot.innerHTML = `
      <!-- 1. Permission Health Center -->
      <article class="card stack" data-pillar="mind" aria-labelledby="perm-health-title">
        <div class="split-row">
          <div>
            <h2 id="perm-health-title" style="font-size:var(--text-xl)">System Setup &amp; Permission Health</h2>
            <p class="small muted">${
              isNative
                ? `Keep your ${androidInfo.isVivo ? 'Origin Island sync, ' : ''}Live Updates, alarms, and usage insights running reliably${androidInfo.isVivo ? ` on Vivo${androidInfo.originOsVersion ? ` · OriginOS ${esc(androidInfo.originOsVersion)}` : ' OriginOS 6'}` : ''}.`
                : 'Preview the 8-point Android 16 health checklist. All native toggles activate inside the installed APK.'
            }</p>
          </div>
          <div class="cluster">
            ${androidInfo.isVivo ? `<span class="badge" data-pillar="warm">Vivo · OriginOS ${esc(androidInfo.originOsVersion || '6')}</span>` : ''}
            <span class="native-status-pill" data-granted="${isNative}">${isNative ? `Android ${esc(androidInfo.androidVersion || '16')} · API ${esc(androidInfo.apiLevel)}` : 'Web Preview'}</span>
          </div>
        </div>

        <div class="perm-score-bar" data-pillar="${health.criticalMissing > 0 && isNative ? 'warm' : 'mind'}">
          <div class="perm-score-head">
            <span class="perm-score-value">${isNative ? `${health.score}/${health.total} Ready` : 'APK Ready · 8 Checks'}</span>
            <span class="perm-score-meta">${
              isNative
                ? health.criticalMissing > 0
                  ? `${health.criticalMissing} essential needed`
                  : 'All essentials active'
                : 'Install APK below to grant'
            }</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="inline-size:${isNative ? pct : 0}%"></div>
          </div>
        </div>

        <div class="perm-list">
          ${health.items
            .map(
              (item) => `<div class="perm-row" data-granted="${item.granted}">
                <div class="perm-row-info">
                  <span class="icon-badge" data-pillar="${item.granted ? 'detox' : item.critical ? 'warm' : 'mind'}">${PERM_ICON}</span>
                  <div class="perm-row-copy">
                    <div class="perm-row-title">${esc(item.label)}${item.critical ? ' · Essential' : ''}</div>
                    <div class="perm-row-desc">${esc(item.detail)}</div>
                  </div>
                </div>
                <div class="perm-row-actions">
                  <span class="native-status-pill" data-granted="${item.granted}">${isNative ? (item.granted ? 'Granted' : 'Needs setup') : 'APK'}</span>
                  <button type="button" class="btn ${item.granted ? 'btn-ghost' : 'btn-secondary'} btn-sm" data-perm-action="${esc(item.action)}" ${isNative ? '' : 'aria-disabled="true"'}>
                    ${item.granted ? 'Manage' : 'Grant'}
                  </button>
                </div>
              </div>`
            )
            .join('')}
        </div>

        <div class="row-item" data-pillar="warm" style="flex-direction:column;align-items:flex-start;gap:4px">
          <span class="small" style="font-weight:700">Vivo T3 5G / OriginOS 6 Keep-Alive Steps</span>
          <p class="xs muted">To stop OriginOS from closing Stead's live Island sync when swiped away: (1) Enable <strong>Autostart</strong>, (2) set Battery to <strong>Unrestricted</strong>, (3) enable <strong>Origin Island</strong> notifications for Stead, and (4) lock Stead in the <strong>Recents</strong> switcher.</p>
        </div>

        <div class="cluster">
          <button type="button" class="btn btn-secondary btn-sm" data-open-appinfo ${isNative ? '' : 'aria-disabled="true"'}>Open App Info</button>
          <button type="button" class="btn btn-ghost btn-sm" data-refresh-android>Refresh Status</button>
        </div>
      </article>

      <!-- 2. Origin Island & Punch-Hole Controls -->
      <article class="card stack" data-pillar="mind" aria-labelledby="cal-title">
        <div class="split-row">
          <div>
            <h2 id="cal-title" style="font-size:var(--text-xl)">Origin Island &amp; Punch-Hole Controls</h2>
            <p class="small muted">Sync Study, Run, Sleep, and Detox straight into Vivo's real Origin Island around the camera cutout — zero duplicate window sitting below it.</p>
          </div>
          <span class="badge" data-pillar="mind">${esc(modeLabelMap[islandMode] || modeLabelMap.auto)}</span>
        </div>

        <div class="field">
          <span class="field-label">Island Mode</span>
          <div class="cluster" role="group" aria-label="Island display mode">
            <button type="button" class="btn ${islandMode === 'auto' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-island-mode="auto" aria-pressed="${islandMode === 'auto'}">Auto</button>
            <button type="button" class="btn ${islandMode === 'origin' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-island-mode="origin" aria-pressed="${islandMode === 'origin'}">Origin Island</button>
            <button type="button" class="btn ${islandMode === 'liveupdate' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-island-mode="liveupdate" aria-pressed="${islandMode === 'liveupdate'}">Live Update</button>
            <button type="button" class="btn ${islandMode === 'overlay' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-island-mode="overlay" aria-pressed="${islandMode === 'overlay'}">Custom Overlay</button>
            <button type="button" class="btn ${islandMode === 'both' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-island-mode="both" aria-pressed="${islandMode === 'both'}">Both</button>
          </div>
          <p class="field-hint">${esc(modeHintMap[islandMode] || modeHintMap.auto)}</p>
        </div>

        ${
          showsOriginControls
            ? `<div class="field">
                <span class="field-label">Origin Island Template</span>
                <div class="cluster" role="group" aria-label="Origin Island wing template">
                  <button type="button" class="btn ${originTpl === 'auto' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-origin-tpl="auto" aria-pressed="${originTpl === 'auto'}">Auto</button>
                  <button type="button" class="btn ${originTpl === 'progress' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-origin-tpl="progress" aria-pressed="${originTpl === 'progress'}">Progress Ring</button>
                  <button type="button" class="btn ${originTpl === 'rhythm' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-origin-tpl="rhythm" aria-pressed="${originTpl === 'rhythm'}">Rhythm Wave</button>
                  <button type="button" class="btn ${originTpl === 'capsule' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-origin-tpl="capsule" aria-pressed="${originTpl === 'capsule'}">Capsule Pill</button>
                  <button type="button" class="btn ${originTpl === 'text_icon' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pillar="mind" data-origin-tpl="text_icon" aria-pressed="${originTpl === 'text_icon'}">Text &amp; Icon</button>
                </div>
                <p class="field-hint">Controls the right-side wing style inside Vivo's native Origin Island.</p>
              </div>`
            : ''
        }

        <div class="calibration-preview" data-cal-preview style="--cal-y:${Math.round(Number(ic.yOffsetDp) || 0)}px;--cal-gap:${Math.round(Number(ic.cameraGapDp) || 38)}px;--cal-scale:${Number(ic.widthScale) || 1}">
          <div class="calibration-status-row">
            <span>9:41</span>
            <span>5G · 100%</span>
          </div>
          <div class="cal-guide-line" aria-hidden="true"></div>
          <div class="cal-pill" aria-hidden="true">
            <span class="cal-wing"><span>Study</span></span>
            <span class="cal-camera-hole"></span>
            <span class="cal-wing"><span class="cal-wing-timer">24:18</span></span>
          </div>
          <div class="cal-caption">${showsOriginControls && !showsOverlayControls ? 'Native Origin Island sync active · Custom overlay hidden' : `Overlay preview · Y ${Number(ic.yOffsetDp) || 0}dp · Gap ${Number(ic.cameraGapDp) || 38}dp · ${(Number(ic.widthScale) || 1).toFixed(2)}×`}</div>
        </div>

        <div class="grid grid-3">
          <div class="field">
            <label class="field-label" for="cal-y-offset">
              <span>Y Offset</span>
              <span class="mono" data-cal-y-lbl>${Number(ic.yOffsetDp) || 0} dp</span>
            </label>
            <input id="cal-y-offset" class="range" type="range" min="-20" max="30" step="1" value="${esc(ic.yOffsetDp ?? 0)}">
          </div>
          <div class="field">
            <label class="field-label" for="cal-gap">
              <span>Camera Gap</span>
              <span class="mono" data-cal-gap-lbl>${Number(ic.cameraGapDp) || 38} dp</span>
            </label>
            <input id="cal-gap" class="range" type="range" min="0" max="72" step="1" value="${esc(ic.cameraGapDp ?? 38)}">
          </div>
          <div class="field">
            <label class="field-label" for="cal-scale">
              <span>Width Scale</span>
              <span class="mono" data-cal-scale-lbl>${(Number(ic.widthScale) || 1).toFixed(2)}×</span>
            </label>
            <input id="cal-scale" class="range" type="range" min="0.8" max="1.25" step="0.05" value="${esc(ic.widthScale ?? 1)}">
          </div>
        </div>

        <div class="stack-sm">
          <label class="switch-row" data-pillar="mind">
            <span class="switch-copy">
              <span class="small" style="font-weight:600">Enable custom floating overlay capsule</span>
              <span class="xs muted">${showsOverlayControls ? 'Active — draws Stead’s own capsule directly on the camera cutout.' : 'Paused automatically in Origin Island / Live Update modes so nothing floats below Origin Island.'}</span>
            </span>
            <input type="checkbox" class="switch" id="toggle-android-overlay" ${profile.androidOverlayEnabled ? 'checked' : ''}>
          </label>
          <label class="switch-row" data-pillar="mind">
            <span class="switch-copy">
              <span class="small" style="font-weight:600">Idle Pill on Home Screen (Custom Overlay)</span>
              <span class="xs muted">Keeps a quiet home-screen pill with quick launchers when Custom Overlay or Both is selected.</span>
            </span>
            <input type="checkbox" class="switch" id="toggle-idle-pill" ${ic.idlePillEnabled !== false ? 'checked' : ''}>
          </label>
          <label class="switch-row" data-pillar="detox">
            <span class="switch-copy">
              <span class="small" style="font-weight:600">Brainrot App Nudge</span>
              <span class="xs muted">Gently pulses a “Back to Stead” cue if a distracting app opens during Detox or Phone-Away Study.</span>
            </span>
            <input type="checkbox" class="switch" id="toggle-brainrot-nudge" ${ic.brainrotNudge !== false ? 'checked' : ''}>
          </label>
          <label class="switch-row" data-pillar="sleep">
            <span class="switch-copy">
              <span class="small" style="font-weight:600">Live Status &amp; Origin Island Sync</span>
              <span class="xs muted">Publishes live Study, Run, Sleep, and Detox progress to Origin Island or Android 16 Live Updates.</span>
            </span>
            <input type="checkbox" class="switch" id="toggle-live-updates" ${ic.liveUpdateEnabled !== false ? 'checked' : ''}>
          </label>
        </div>

        <div class="cluster">
          <button type="button" class="btn btn-primary btn-sm" data-pillar="mind" data-test-origin-island>Test Origin Island (15s)</button>
          <button type="button" class="btn btn-secondary btn-sm" data-open-origin-settings ${isNative ? '' : 'aria-disabled="true"'}>Origin Island Settings</button>
          <button type="button" class="btn btn-secondary btn-sm" data-test-live-update>Test Live Update</button>
          <button type="button" class="btn btn-ghost btn-sm" data-align-guide>Align Guide (5s)</button>
          <button type="button" class="btn btn-ghost btn-sm" data-cal-reset>Reset Position</button>
        </div>
        ${
          originTestResult
            ? `<div class="row-item" data-pillar="${originTestResult.ok ? 'detox' : 'warm'}">
                <span class="small">${esc(originTestResult.message || 'Origin Island test posted.')}</span>
                <span class="native-status-pill" data-granted="${Boolean(originTestResult.ok)}">${originTestResult.ok ? (originTestResult.isVivo ? 'Sent to Vivo' : 'Sent') : 'Check setup'}</span>
              </div>`
            : ''
        }
        ${
          liveTestResult
            ? `<div class="row-item" data-pillar="${liveTestResult.promoted ? 'detox' : 'warm'}">
                <span class="small">${esc(liveTestResult.message || (liveTestResult.promoted ? 'Live Update promoted cleanly.' : 'Posted as standard notification.'))}</span>
                <span class="native-status-pill" data-granted="${Boolean(liveTestResult.promoted)}">${liveTestResult.promoted ? 'Promoted' : 'Standard'}</span>
              </div>`
            : ''
        }
      </article>

      <!-- 3. Gentle Alarms + Widget & Quick Settings Tile Guide -->
      <div class="grid grid-2">
        <article class="card stack" data-pillar="warm" aria-labelledby="alarms-title">
          <div class="split-row">
            <h2 id="alarms-title" style="font-size:var(--text-xl)">Gentle Daily Alarms</h2>
            <span class="badge" data-pillar="warm">${CLOCK_ICON}<span>Exact when granted</span></span>
          </div>
          <p class="small muted">Respects your quiet hours and survives phone restarts.</p>
          <div class="stack-sm">
            <label class="switch-row">
              <span class="switch-copy">
                <span class="small" style="font-weight:600">Work Hard-Stop · ${esc(fmtHour24(profile.workStopHour))}</span>
                <span class="xs muted">Gentle reminder to close tabs and reclaim your evening.</span>
              </span>
              <input type="checkbox" class="switch" data-alarm-key="workStopEnabled" ${alarms.workStopEnabled !== false ? 'checked' : ''}>
            </label>
            <label class="switch-row" data-pillar="sleep">
              <span class="switch-copy">
                <span class="small" style="font-weight:600">Bedtime Wind-Down · ${esc(profile.bedtime)}</span>
                <span class="xs muted">Soft cue 45 minutes before target sleep to dim screens.</span>
              </span>
              <input type="checkbox" class="switch" data-alarm-key="bedtimeEnabled" ${alarms.bedtimeEnabled !== false ? 'checked' : ''}>
            </label>
            <label class="switch-row" data-pillar="detox">
              <span class="switch-copy">
                <span class="small" style="font-weight:600">Morning Phone-Free · ${esc(profile.wakeTime)}</span>
                <span class="xs muted">Protects your first unhurried minutes from newsfeeds.</span>
              </span>
              <input type="checkbox" class="switch" data-alarm-key="morningEnabled" ${alarms.morningEnabled !== false ? 'checked' : ''}>
            </label>
          </div>
        </article>

        <article class="sync-status-card" aria-labelledby="sync-title">
          <div class="sync-status-head">
            <h2 id="sync-title" style="font-size:var(--text-xl)">Cross-Device Sync Server</h2>
            <span class="sync-pill" data-status="${esc(syncStatus)}"><span class="sync-pill-dot" aria-hidden="true"></span>${esc(syncStatus)}</span>
          </div>
          <p class="sync-meta">Last synced: ${esc(formatSyncedTime(syncCfg.lastSyncedAt))}${syncMessage ? ` · ${esc(syncMessage)}` : ''}</p>
          ${lastPairCode ? `<div class="row-item" data-pillar="mind"><span class="small">Pairing code: <strong class="mono">${esc(lastPairCode)}</strong></span><span class="xs muted">Paired</span></div>` : ''}
          <div class="field">
            <label class="field-label xs" for="sync-url">Server URL</label>
            <input id="sync-url" class="input mono" type="url" placeholder="${esc(defaultUrlHint)}" value="${esc(syncCfg.serverUrl || '')}">
          </div>
          <div class="grid grid-2">
            <div class="field">
              <label class="field-label xs" for="sync-device">Device name</label>
              <input id="sync-device" class="input" type="text" maxlength="64" placeholder="Vivo T3 5G" value="${esc(syncCfg.deviceName || 'Stead Device')}">
            </div>
            <div class="field">
              <label class="field-label xs" for="sync-existing-key">Existing key (optional)</label>
              <input id="sync-existing-key" class="input mono" type="password" autocomplete="off" placeholder="Link another device">
            </div>
          </div>
          <div class="cluster">
            <button type="button" class="btn btn-primary btn-sm" data-pillar="mind" data-sync-pair>${syncCfg.syncKey ? 'Re-pair Device' : 'Pair Device'}</button>
            <button type="button" class="btn btn-secondary btn-sm" data-sync-now ${syncCfg.syncKey ? '' : 'aria-disabled="true"'}>Sync Now</button>
            ${syncCfg.syncKey ? '<button type="button" class="btn btn-ghost btn-sm" data-sync-disconnect>Disconnect</button>' : ''}
          </div>
        </article>
      </div>

      <!-- 4. Home Screen Widget & Quick Settings Tile Guide -->
      <article class="card stack" aria-labelledby="widget-guide-title">
        <div class="split-row">
          <div>
            <h2 id="widget-guide-title" style="font-size:var(--text-xl)">Home Screen Widget &amp; Quick Settings Tile</h2>
            <p class="small muted">Start focus, movement, or detox without even opening the app.</p>
          </div>
          ${isNative ? '<button type="button" class="btn btn-secondary btn-sm" data-refresh-widget>Refresh Widget</button>' : ''}
        </div>
        <div class="widget-guide-grid">
          <div class="widget-guide-item">
            <div class="widget-mockup" aria-label="4 by 2 home screen widget preview">
              <div class="widget-mockup-stats">
                <div><div class="widget-mockup-val">${esc(today.studyMins)}m</div><div class="widget-mockup-lbl">Study</div></div>
                <div><div class="widget-mockup-val">${Number(today.runKm).toFixed(1)}</div><div class="widget-mockup-lbl">Run km</div></div>
                <div><div class="widget-mockup-val">${Number(today.phoneFreeHrs).toFixed(1)}h</div><div class="widget-mockup-lbl">Free</div></div>
                <div><div class="widget-mockup-val">${Number(today.sleepHrs).toFixed(1)}h</div><div class="widget-mockup-lbl">Sleep</div></div>
              </div>
              <div class="widget-mockup-actions">
                <button type="button" class="widget-mockup-btn" data-pillar="mind" data-wlaunch="study">Study</button>
                <button type="button" class="widget-mockup-btn" data-pillar="move" data-wlaunch="run">Run</button>
                <button type="button" class="widget-mockup-btn" data-pillar="detox" data-wlaunch="detox">Detox</button>
                <button type="button" class="widget-mockup-btn" data-pillar="sleep" data-wlaunch="sleep">Sleep</button>
              </div>
            </div>
            <p class="xs muted"><strong>Add Widget:</strong> Long-press an empty spot on your home screen → <strong>Widgets</strong> → <strong>Stead</strong> (4×2). Tapping any button launches straight into the live Atomic Island.</p>
          </div>
          <div class="widget-guide-item">
            <div class="qs-tile-mockup" aria-label="Quick Settings tile preview">
              <span class="icon-badge" data-pillar="mind">${PERM_ICON}</span>
              <div class="qs-tile-copy">
                <span class="qs-tile-title">Stead Focus</span>
                <span class="qs-tile-sub">25m Study + Detox Dual Island</span>
              </div>
            </div>
            <p class="xs muted"><strong>Add Quick Settings Tile:</strong> Swipe down twice from the top of your screen → tap the pencil/<strong>Edit</strong> icon → drag <strong>Stead Focus</strong> into your active tiles.</p>
          </div>
        </div>
      </article>
    `;

    // Wire permission rows
    slot.querySelectorAll('[data-perm-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const actionName = btn.dataset.permAction;
        if (!isNative) {
          ctx.toast('Available inside APK', 'Install the Android 16 APK below to grant native permissions.', 'warm');
          return;
        }
        if (typeof bridge[actionName] === 'function') {
          bridge[actionName]();
        }
      });
    });

    slot.querySelector('[data-open-appinfo]')?.addEventListener('click', () => {
      if (!isNative) {
        ctx.toast('Available inside APK', 'App Info opens inside the installed Android app.', 'warm');
        return;
      }
      bridge.openAppInfoSettings();
    });

    slot.querySelector('[data-refresh-android]')?.addEventListener('click', () => {
      renderAndroidSection();
      ctx.toast('Status refreshed', isNative ? `API ${androidInfo.apiLevel} · ${androidInfo.deviceModel || 'Device'}` : 'Running in web preview mode', 'mind');
    });

    // Wire calibration preview & sliders without losing focus
    const previewEl = slot.querySelector('[data-cal-preview]');
    const updateCalPreview = (patch) => {
      const next = island.setConfig ? island.setConfig(patch) : store.updateIslandConfig(patch);
      if (previewEl) {
        previewEl.style.setProperty('--cal-y', `${Math.round(Number(next.yOffsetDp) || 0)}px`);
        previewEl.style.setProperty('--cal-gap', `${Math.round(Number(next.cameraGapDp) || 38)}px`);
        previewEl.style.setProperty('--cal-scale', `${Number(next.widthScale) || 1}`);
        const cap = previewEl.querySelector('.cal-caption');
        if (cap) cap.textContent = `Live preview · Y ${next.yOffsetDp}dp · Gap ${next.cameraGapDp}dp · ${Number(next.widthScale).toFixed(2)}×`;
      }
      const yl = slot.querySelector('[data-cal-y-lbl]');
      const gl = slot.querySelector('[data-cal-gap-lbl]');
      const sl = slot.querySelector('[data-cal-scale-lbl]');
      if (yl) yl.textContent = `${next.yOffsetDp} dp`;
      if (gl) gl.textContent = `${next.cameraGapDp} dp`;
      if (sl) sl.textContent = `${Number(next.widthScale).toFixed(2)}×`;
    };

    slot.querySelector('#cal-y-offset')?.addEventListener('input', (e) => updateCalPreview({ yOffsetDp: Number(e.target.value) }));
    slot.querySelector('#cal-gap')?.addEventListener('input', (e) => updateCalPreview({ cameraGapDp: Number(e.target.value) }));
    slot.querySelector('#cal-scale')?.addEventListener('input', (e) => updateCalPreview({ widthScale: Number(e.target.value) }));

    slot.querySelector('#toggle-android-overlay')?.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      store.updateProfile({ androidOverlayEnabled: enabled });
      bridge.setOverlayEnabled(enabled);
      ctx.toast(enabled ? 'Overlay enabled' : 'Overlay paused', isNative ? 'Floating Atomic Island synced.' : 'Saved for Android APK.', 'mind');
    });
    slot.querySelector('#toggle-idle-pill')?.addEventListener('change', (e) => updateCalPreview({ idlePillEnabled: e.target.checked }));
    slot.querySelector('#toggle-brainrot-nudge')?.addEventListener('change', (e) => updateCalPreview({ brainrotNudge: e.target.checked }));
    slot.querySelector('#toggle-live-updates')?.addEventListener('change', (e) => updateCalPreview({ liveUpdateEnabled: e.target.checked }));

    slot.querySelectorAll('[data-island-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.islandMode;
        if (island.setConfig) island.setConfig({ islandMode: mode });
        else store.updateIslandConfig({ islandMode: mode });
        bridge.triggerHaptic('light');
        renderAndroidSection();
        ctx.toast('Island mode updated', mode === 'origin' ? 'Synced to Vivo Origin Island (duplicate overlay hidden).' : mode === 'auto' ? 'Auto selects Origin Island on Vivo/iQOO.' : `Switched to ${btn.textContent.trim()}.`, 'mind');
      });
    });

    slot.querySelectorAll('[data-origin-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = btn.dataset.originTpl;
        if (island.setConfig) island.setConfig({ originIslandTemplate: tpl });
        else store.updateIslandConfig({ originIslandTemplate: tpl });
        bridge.triggerHaptic('light');
        renderAndroidSection();
        ctx.toast('Origin Island template set', `${btn.textContent.trim()} style will apply to live updates.`, 'mind');
      });
    });

    slot.querySelector('[data-test-origin-island]')?.addEventListener('click', () => {
      const res = bridge.testOriginIsland();
      originTestResult = res;
      bridge.triggerHaptic('light');
      renderAndroidSection();
    });

    slot.querySelector('[data-open-origin-settings]')?.addEventListener('click', () => {
      if (!isNative) {
        ctx.toast('Available inside APK', 'Origin Island settings open inside the Vivo Android 16 app.', 'warm');
        return;
      }
      bridge.openOriginIslandSettings();
    });

    slot.querySelector('[data-align-guide]')?.addEventListener('click', () => {
      if (guideTimer) window.clearTimeout(guideTimer);
      previewEl?.classList.add('is-guiding');
      bridge.showAlignmentGuide(5000);
      bridge.triggerHaptic('light');
      ctx.toast('Alignment guide active (5s)', isNative ? 'Check the crosshair around your camera punch-hole.' : 'Crosshair shown in live preview above.', 'mind');
      guideTimer = window.setTimeout(() => {
        previewEl?.classList.remove('is-guiding');
      }, 5000);
    });

    slot.querySelector('[data-test-live-update]')?.addEventListener('click', () => {
      const res = bridge.testLiveUpdate();
      liveTestResult = res;
      bridge.triggerHaptic('light');
      renderAndroidSection();
    });

    slot.querySelector('[data-cal-reset]')?.addEventListener('click', () => {
      if (island.setConfig) island.setConfig({ yOffsetDp: 0, cameraGapDp: 38, widthScale: 1.0 });
      else store.updateIslandConfig({ yOffsetDp: 0, cameraGapDp: 38, widthScale: 1.0 });
      renderAndroidSection();
      ctx.toast('Calibration reset', 'Centered back to defaults.', 'mind');
    });

    // Wire gentle alarms
    slot.querySelectorAll('[data-alarm-key]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.alarmKey;
        if (store.updateAlarms) store.updateAlarms({ [key]: input.checked });
        bridge.triggerHaptic('light');
        ctx.toast(input.checked ? 'Reminder enabled' : 'Reminder paused', isNative ? 'Alarm schedule synced natively.' : 'Saved locally.', 'warm');
      });
    });

    // Wire Sync Server controls
    slot.querySelector('[data-sync-pair]')?.addEventListener('click', async () => {
      const urlVal = slot.querySelector('#sync-url')?.value.trim() || defaultUrlHint;
      const devVal = slot.querySelector('#sync-device')?.value.trim() || 'Stead Device';
      const existingVal = slot.querySelector('#sync-existing-key')?.value.trim() || '';
      syncStatus = 'syncing';
      syncMessage = 'Pairing…';
      renderAndroidSection();
      const res = await store.pairSyncServer(urlVal, devVal, existingVal);
      if (res.ok) {
        syncStatus = 'connected';
        lastPairCode = res.pairCode || '';
        syncMessage = `Paired (${res.deviceCount} device${res.deviceCount === 1 ? '' : 's'})`;
        bridge.triggerHaptic('success');
        ctx.toast('Device paired', 'Ready to sync across devices.', 'detox');
      } else {
        syncStatus = 'error';
        syncMessage = res.error || 'Could not pair';
        ctx.toast('Pairing failed', syncMessage, 'warm');
      }
      renderAndroidSection();
    });

    slot.querySelector('[data-sync-now]')?.addEventListener('click', async () => {
      if (!store.getState().profile.sync?.syncKey) {
        ctx.toast('Pair first', 'Enter your sync server URL and tap Pair Device.', 'warm');
        return;
      }
      syncStatus = 'syncing';
      syncMessage = 'Syncing…';
      renderAndroidSection();
      const res = await store.syncNow('both');
      if (res.ok) {
        syncStatus = 'connected';
        syncMessage = res.pulled && res.pushed ? 'Pulled & pushed' : res.pushed ? 'Uploaded' : 'Up to date';
        bridge.triggerHaptic('success');
        ctx.toast('Synced cleanly', syncMessage, 'detox');
      } else {
        syncStatus = 'error';
        syncMessage = res.error || 'Sync failed';
        ctx.toast('Sync failed', syncMessage, 'warm');
      }
      renderAndroidSection();
    });

    slot.querySelector('[data-sync-disconnect]')?.addEventListener('click', () => {
      store.updateSyncConfig({ syncKey: '', lastSyncedAt: null });
      syncStatus = 'offline';
      syncMessage = 'Disconnected';
      lastPairCode = '';
      renderAndroidSection();
      ctx.toast('Disconnected', 'Local device data stays intact.', 'warm');
    });

    // Wire Widget & Quick Launch preview
    slot.querySelector('[data-refresh-widget]')?.addEventListener('click', () => {
      bridge.refreshWidget();
      ctx.toast('Widget refreshed', 'Latest Today numbers sent to your home screen.', 'mind');
    });
    slot.querySelectorAll('[data-wlaunch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.wlaunch;
        if (t === 'run') island.startActivity('run', { label: 'Easy Run', targetKm: profile.dailyGoals.runKm, mode: 'run' });
        else if (t === 'study') {
          const sk = store.getActiveSkills()[0];
          island.startActivity('study', { label: sk ? sk.name : 'Deep Focus', skillId: sk?.id || null, targetSec: 25 * 60, phoneAway: true });
        } else if (t === 'detox') island.startActivity('detox', { label: 'Phone-Free Shield', targetSec: 30 * 60 });
        else if (t === 'sleep') island.startActivity('sleep', { label: 'Evening Wind-Down', targetSec: 45 * 60, mode: 'windDown' });
        island.expand(t);
      });
    });
  }

  function confirmReset(mode) {
    const isSample = mode === 'sample';
    const modal = ctx.openModal({
      title: isSample ? 'Load 14-day starter journey?' : 'Start completely fresh?',
      compact: true,
      content: `<p class="small muted">${
        isSample
          ? 'This replaces current local data with a realistic 14-day sample journey so you can explore charts and comparisons.'
          : 'This clears your local skills, notes, sessions, and history on this device so you can begin from day one.'
      } Consider exporting a JSON backup first.</p>
      <div class="modal-footer" style="padding:var(--space-4) 0 0;border-block-start:1px solid var(--hairline)">
        <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
        <button type="button" class="btn ${isSample ? 'btn-primary' : 'btn-danger'}" data-confirm-reset>${isSample ? 'Load Sample Data' : 'Clear & Start Fresh'}</button>
      </div>`,
    });
    modal.body.querySelector('[data-modal-cancel]')?.addEventListener('click', () => modal.close());
    modal.body.querySelector('[data-confirm-reset]')?.addEventListener('click', () => {
      if (isSample) {
        store.resetToSample();
        ctx.toast('Starter journey loaded', '14 days of sample data ready to explore.', 'mind');
      } else {
        store.resetToFresh();
        ctx.toast('Fresh start ready', 'Blank slate created on this device.', 'detox');
      }
      modal.close();
      paint();
    });
  }

  function paint() {
    const state = store.getState();
    const profile = state.profile;
    const isNative = bridge.isAndroid();
    const currentTheme = profile.theme || 'auto';
    const summaryText = buildWeeklySummaryText(store);

    container.innerHTML = `<div class="view-stack view-enter">
      <header class="view-header">
        <div class="view-header-copy">
          <span class="eyebrow">Work-to-Live Designer</span>
          <h1 tabindex="-1">Rhythm &amp; Settings</h1>
          <p class="lede">Design your 24 hours around sleep, learning, health, and real life — then close work cleanly.</p>
        </div>
      </header>

      <!-- 24-Hour Work-to-Live Balance Wheel -->
      <section class="card stack" aria-labelledby="wheel-title">
        <div class="section-head">
          <div>
            <h2 id="wheel-title">24-Hour Balance Wheel</h2>
            <p class="small muted">Slide your work hard-stop hour and watch how much evening life returns to you immediately.</p>
          </div>
          <span class="badge" data-pillar="warm">Hard-Stop ${fmtHour24(profile.workStopHour)}</span>
        </div>

        <div class="wheel-layout">
          <div class="wheel-stage">
            <div data-wheel-svg class="w-full" style="display:flex;justify-content:center"></div>
            <div class="wheel-stats" data-wheel-stats></div>
          </div>

          <div class="stack">
            <div class="field">
              <label class="field-label" for="prof-name">Your name</label>
              <input id="prof-name" class="input" type="text" maxlength="48" value="${esc(profile.name)}">
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label class="field-label" for="rhy-wake">Wake time</label>
                <input id="rhy-wake" class="input mono" type="time" value="${esc(profile.wakeTime)}">
              </div>
              <div class="field">
                <label class="field-label" for="rhy-bed">Target bedtime</label>
                <input id="rhy-bed" class="input mono" type="time" value="${esc(profile.bedtime)}">
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="rhy-work-start">
                <span>Work start hour</span>
                <span class="mono" data-work-start-lbl>${fmtHour24(profile.workStartHour)}</span>
              </label>
              <input id="rhy-work-start" class="range" type="range" min="5" max="12" step="0.5" value="${esc(profile.workStartHour)}" data-pillar="mind">
            </div>
            <div class="field">
              <label class="field-label" for="rhy-work-stop">
                <span>Work hard-stop hour</span>
                <span class="mono" style="color:var(--color-warm-ink)" data-work-stop-lbl>${fmtHour24(profile.workStopHour)}</span>
              </label>
              <input id="rhy-work-stop" class="range" type="range" min="12" max="22" step="0.5" value="${esc(profile.workStopHour)}" data-pillar="warm">
            </div>
            <div class="field">
              <label class="field-label" for="rhy-move">
                <span>Daily movement reserve</span>
                <span class="mono" data-move-lbl>${moveReserve.toFixed(1)}h</span>
              </label>
              <input id="rhy-move" class="range" type="range" min="0.5" max="2.5" step="0.5" value="${moveReserve}" data-pillar="move">
            </div>
          </div>
        </div>
      </section>

      <!-- Evening Reflection + Weekly Summary -->
      <div class="grid grid-2">
        <section class="card stack" data-reflection-slot aria-labelledby="reflect-title"></section>

        <section class="card stack" aria-labelledby="summary-title">
          <div class="split-row">
            <h2 id="summary-title" style="font-size:var(--text-xl)">Weekly Summary</h2>
            <span class="badge" data-pillar="mind">You vs. You</span>
          </div>
          <pre class="summary-box" data-summary-pre>${esc(summaryText)}</pre>
          <div class="cluster no-print">
            <button type="button" class="btn btn-primary btn-sm" data-pillar="mind" data-copy-summary>Copy Summary</button>
            <button type="button" class="btn btn-secondary btn-sm" data-print-summary>Print / Save PDF</button>
          </div>
        </section>
      </div>

      <!-- Atomic Island Appearance -->
      <section class="card stack" aria-labelledby="island-settings-title">
        <h2 id="island-settings-title" style="font-size:var(--text-xl)">Atomic Island &amp; Appearance</h2>

        <div class="grid grid-2">
          <div class="stack">
            <div class="field">
              <span class="field-label">Circadian theme</span>
              <div class="segmented" role="group" aria-label="Theme selection">
                <button type="button" data-set-theme="auto" aria-pressed="${currentTheme === 'auto'}">Auto</button>
                <button type="button" data-set-theme="day" aria-pressed="${currentTheme === 'day'}">Day Clarity</button>
                <button type="button" data-set-theme="evening" aria-pressed="${currentTheme === 'evening'}">Evening Rest</button>
              </div>
            </div>

            <div class="stack-sm">
              <span class="small" style="font-weight:600">Try Live Multi-Activity Morphing</span>
              <div class="cluster">
                <button type="button" class="btn btn-soft btn-sm" data-pillar="mind" data-demo-dual-study>Try Dual Island (Study + Detox)</button>
                <button type="button" class="btn btn-soft btn-sm" data-pillar="move" data-demo-dual-run>Try Run + Sleep Reminder</button>
                <button type="button" class="btn btn-ghost btn-sm" data-demo-toast>Preview Cutoff Toast</button>
              </div>
            </div>
          </div>

          <div class="stack-sm">
            <label class="switch-row" data-pillar="mind">
              <span class="switch-copy">
                <span class="small" style="font-weight:600">Preview OriginOS 6 punch-hole frame</span>
                <span class="xs muted">${isNative ? 'Hardware cutout insets applied automatically.' : 'Simulates the floating capsule wrapping around a phone camera dot.'}</span>
              </span>
              <input type="checkbox" class="switch" id="toggle-preview-cutout" ${profile.islandPreviewMode ? 'checked' : ''}>
            </label>

            <label class="switch-row" data-pillar="sleep">
              <span class="switch-copy">
                <span class="small" style="font-weight:600">Gentle audio chimes &amp; soundscapes</span>
                <span class="xs muted">Procedural calm audio generated quietly on device.</span>
              </span>
              <input type="checkbox" class="switch" id="toggle-sound" ${profile.soundEnabled ? 'checked' : ''}>
            </label>
          </div>
        </div>
      </section>

      <!-- System Setup & Vivo OriginOS 6 Hub (Permission Health, Calibration, Alarms, Sync, Widget/Tile) -->
      <div class="stack-lg" data-android-slot aria-label="System setup and Vivo OriginOS 6 hub"></div>

      <!-- Download Android 16 APK Banner -->
      <section class="apk-banner no-print" aria-labelledby="apk-title">
        <div class="cluster-lg" style="flex:1;min-inline-size:220px">
          <img class="apk-icon" src="./assets/app-icon-192.png" alt="Stead app icon" width="48" height="48">
          <div class="stack-sm" style="gap:2px">
            <h2 id="apk-title" style="font-size:var(--text-xl);color:var(--color-mind-ink)">${isNative ? 'Stead Android 16 Installed' : 'Stead for Android 16'}</h2>
            <p class="small" style="color:var(--color-mind-ink);opacity:0.9">${
              isNative
                ? 'Running natively on your device with offline storage and live capsule sync.'
                : 'Install the offline companion APK for the floating OriginOS 6-style overlay capsule and promoted Live Update notifications.'
            }</p>
          </div>
        </div>
        ${
          isNative
            ? `<span class="native-status-pill" data-granted="true">Installed · v${esc(androidInfo.appVersion || '2.1.0')}</span>`
            : `<a class="btn btn-primary" data-pillar="mind" href="./download/Stead-Android16.apk" download="Stead-Android16.apk">Download Android 16 APK</a>`
        }
      </section>

      <!-- Local Data Controls -->
      <section class="card stack no-print" aria-labelledby="data-title">
        <div class="split-row">
          <div>
            <h2 id="data-title" style="font-size:var(--text-xl)">Local Data &amp; Privacy</h2>
            <p class="small muted">Everything stays privately on this device. No cloud account, no ads, no tracking feeds.</p>
          </div>
          <span class="badge" data-pillar="detox">Private &amp; Offline</span>
        </div>
        <div class="cluster">
          <button type="button" class="btn btn-secondary btn-sm" data-export-json>Export JSON Backup</button>
          <label class="btn btn-secondary btn-sm" for="import-json-input" style="cursor:pointer">Import JSON Backup</label>
          <input id="import-json-input" class="visually-hidden" type="file" accept=".json,application/json">
          <button type="button" class="btn btn-ghost btn-sm" data-reset-sample>Load Starter Journey</button>
          <button type="button" class="btn btn-danger btn-sm" data-reset-fresh>Start Fresh</button>
        </div>
      </section>
    </div>`;

    renderWheelArea();
    renderReflectionCard();
    renderAndroidSection();
    bindEvents();
  }

  function bindEvents() {
    container.querySelector('#prof-name')?.addEventListener('change', (e) => {
      const name = e.target.value.trim() || 'Friend';
      store.updateProfile({ name });
      ctx.toast('Saved name', `Hello, ${name}.`, 'mind');
    });

    const syncTimes = () => {
      const wake = container.querySelector('#rhy-wake')?.value || '06:45';
      const bed = container.querySelector('#rhy-bed')?.value || '22:45';
      const ws = Number(container.querySelector('#rhy-work-start')?.value) || 9;
      const we = Math.max(ws + 1, Number(container.querySelector('#rhy-work-stop')?.value) || 18);
      store.updateProfile({ wakeTime: wake, bedtime: bed, workStartHour: ws, workStopHour: we });
      const wsLbl = container.querySelector('[data-work-start-lbl]');
      const weLbl = container.querySelector('[data-work-stop-lbl]');
      if (wsLbl) wsLbl.textContent = fmtHour24(ws);
      if (weLbl) weLbl.textContent = fmtHour24(we);
      renderWheelArea();
    };

    container.querySelector('#rhy-wake')?.addEventListener('change', syncTimes);
    container.querySelector('#rhy-bed')?.addEventListener('change', syncTimes);
    container.querySelector('#rhy-work-start')?.addEventListener('input', syncTimes);
    container.querySelector('#rhy-work-stop')?.addEventListener('input', syncTimes);
    container.querySelector('#rhy-move')?.addEventListener('input', (e) => {
      moveReserve = Number(e.target.value);
      const lbl = container.querySelector('[data-move-lbl]');
      if (lbl) lbl.textContent = `${moveReserve.toFixed(1)}h`;
      renderWheelArea();
    });

    container.querySelector('[data-copy-summary]')?.addEventListener('click', async () => {
      const txt = buildWeeklySummaryText(store);
      try {
        await navigator.clipboard.writeText(txt);
        ctx.toast('Summary copied', 'Ready to share or save in your journal.', 'mind');
      } catch {
        ctx.toast('Copy unavailable', 'Select the summary box text manually to copy.', 'warm');
      }
    });

    container.querySelector('[data-print-summary]')?.addEventListener('click', () => {
      window.print();
    });

    container.querySelectorAll('[data-set-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.setTheme;
        if (ctx.setTheme) ctx.setTheme(mode);
        else store.updateProfile({ theme: mode });
        container.querySelectorAll('[data-set-theme]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
        bridge.triggerHaptic('light');
      });
    });

    container.querySelector('#toggle-preview-cutout')?.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      store.updateProfile({ islandPreviewMode: enabled });
      island.setPreviewMode(enabled);
      ctx.toast(
        enabled ? 'Punch-hole frame on' : 'Punch-hole frame off',
        enabled ? 'Check the top center Atomic Island.' : 'Returned to standard floating pill.',
        'mind'
      );
    });

    container.querySelector('#toggle-sound')?.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      audio.setEnabled(enabled);
      store.updateProfile({ soundEnabled: enabled });
      if (enabled) audio.playChime('soft');
    });

    container.querySelector('[data-demo-dual-study]')?.addEventListener('click', () => {
      const sk = store.getActiveSkills()[0];
      island.startActivity('study', {
        label: sk ? sk.name : 'Deep Focus',
        skillId: sk ? sk.id : null,
        targetSec: 25 * 60,
        ambient: 'brownNoise',
        phoneAway: true,
      });
      island.collapse();
      bridge.triggerHaptic('medium');
    });

    container.querySelector('[data-demo-dual-run]')?.addEventListener('click', () => {
      island.startActivity('run', { label: 'Evening Easy Loop', targetKm: 4.0, mode: 'run' });
      island.startActivity('sleep', { label: 'Wind-Down Reminder', targetSec: 45 * 60, mode: 'windDown' });
      island.collapse();
      bridge.triggerHaptic('medium');
    });

    container.querySelector('[data-demo-toast]')?.addEventListener('click', () => {
      audio.playChime('cutoff');
      island.pulseToast('Work day complete', 'Close your tabs — go live.', 'warm');
    });

    container.querySelector('[data-export-json]')?.addEventListener('click', () => {
      const json = store.exportJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stead-backup-${store.getTodayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      ctx.toast('Backup downloaded', 'Keep it anywhere safe offline.', 'detox');
    });

    container.querySelector('#import-json-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = store.importJSON(String(reader.result || ''));
        if (res.ok) {
          bridge.triggerHaptic('success');
          ctx.toast('Backup restored', 'Your local journey is back in place.', 'detox');
          paint();
        } else {
          ctx.toast('Import skipped', res.error, 'warm');
        }
      };
      reader.readAsText(file);
    });

    container.querySelector('[data-reset-sample]')?.addEventListener('click', () => confirmReset('sample'));
    container.querySelector('[data-reset-fresh]')?.addEventListener('click', () => confirmReset('fresh'));
  }

  paint();

  unsubPerm = bridge.onPermissionState(() => {
    const active = document.activeElement;
    if (active && active.closest('[data-android-slot]') && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
    renderAndroidSection();
  });
  unsubStore = store.subscribe((_s, reason) => {
    if (reason === 'session' || reason === 'today' || reason === 'checklist') {
      const pre = container.querySelector('[data-summary-pre]');
      if (pre) pre.textContent = buildWeeklySummaryText(store);
    }
  });

  return () => {
    if (guideTimer) window.clearTimeout(guideTimer);
    if (unsubPerm) unsubPerm();
    if (unsubStore) unsubStore();
  };
}
