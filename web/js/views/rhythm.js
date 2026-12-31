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
  let unsubPerm = null;
  let unsubStore = null;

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

  function renderAndroidSection() {
    const slot = container.querySelector('[data-android-slot]');
    if (!slot) return;
    androidInfo = bridge.getAndroidInfo();
    const isNative = androidInfo.isAndroid;
    const profile = store.getState().profile;

    slot.innerHTML = `<div class="split-row">
        <h2 style="font-size:var(--text-xl)">Android 16 Native Controls</h2>
        <span class="native-status-pill" data-granted="${isNative}">${isNative ? `Android ${esc(androidInfo.androidVersion || '16')} · API ${esc(androidInfo.apiLevel)}` : 'Web Preview Mode'}</span>
      </div>
      <p class="small muted">${
        isNative
          ? 'Manage live floating OriginOS 6-style overlay capsules, promoted Live Update notifications, and phone usage helpers.'
          : 'When installed as the Android 16 APK, these switches unlock native floating overlay pills, Live Update notifications, and hardware step sensing.'
      }</p>

      <div class="list-divided">
        <div class="row-item">
          <span class="small">Floating Atomic Island Overlay</span>
          <span class="native-status-pill" data-granted="${androidInfo.overlayGranted}">${isNative ? (androidInfo.overlayGranted ? 'Granted' : 'Permission needed') : 'APK ready'}</span>
        </div>
        <div class="row-item">
          <span class="small">Live Updates &amp; Notifications</span>
          <span class="native-status-pill" data-granted="${androidInfo.notificationsGranted}">${isNative ? (androidInfo.notificationsGranted ? (androidInfo.promotedNotificationsSupported ? 'Promoted Live Ready' : 'Granted') : 'Permission needed') : 'APK ready'}</span>
        </div>
        <div class="row-item">
          <span class="small">Digital Wellbeing / Usage Access</span>
          <span class="native-status-pill" data-granted="${androidInfo.usageStatsGranted}">${isNative ? (androidInfo.usageStatsGranted ? 'Granted' : 'Optional') : 'Manual guide on web'}</span>
        </div>
        <div class="row-item">
          <span class="small">Hardware Step Counter</span>
          <span class="native-status-pill" data-granted="${androidInfo.stepsSupported && androidInfo.activityRecognitionGranted}">${isNative ? (androidInfo.stepsSupported ? 'Supported' : 'No sensor') : 'Simulated in browser'}</span>
        </div>
      </div>

      <label class="switch-row" data-pillar="mind">
        <span class="switch-copy">
          <span class="small" style="font-weight:600">Enable floating overlay capsule</span>
          <span class="xs muted">Keeps live Run, Study, Sleep, or Detox pill ticking outside the app.</span>
        </span>
        <input type="checkbox" class="switch" id="toggle-android-overlay" ${profile.androidOverlayEnabled ? 'checked' : ''}>
      </label>

      <div class="cluster">
        <button type="button" class="btn btn-secondary btn-sm" data-req-perms ${isNative ? '' : 'aria-disabled="true"'}>Request Permissions</button>
        <button type="button" class="btn btn-secondary btn-sm" data-open-usage ${isNative ? '' : 'aria-disabled="true"'}>Open Usage Access</button>
        <button type="button" class="btn btn-ghost btn-sm" data-refresh-android>Refresh Status</button>
      </div>`;

    slot.querySelector('#toggle-android-overlay')?.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      store.updateProfile({ androidOverlayEnabled: enabled });
      bridge.setOverlayEnabled(enabled);
      ctx.toast(
        enabled ? 'Overlay enabled' : 'Overlay paused',
        isNative ? 'Floating Atomic Island preference synced.' : 'Saved for when you run the Android APK.',
        'mind'
      );
    });
    slot.querySelector('[data-req-perms]')?.addEventListener('click', () => {
      if (!isNative) {
        ctx.toast('Available inside APK', 'Install the Android 16 APK below to grant native permissions.', 'warm');
        return;
      }
      bridge.requestAndroidPermissions();
    });
    slot.querySelector('[data-open-usage]')?.addEventListener('click', () => {
      if (!isNative) {
        ctx.toast('Available inside APK', 'On web, visit the Detox tab for the manual screen-time guide.', 'warm');
        return;
      }
      bridge.openUsageSettings();
    });
    slot.querySelector('[data-refresh-android]')?.addEventListener('click', () => {
      renderAndroidSection();
      ctx.toast('Status refreshed', isNative ? `API ${androidInfo.apiLevel} · ${androidInfo.deviceModel || 'Device'}` : 'Running in web preview mode', 'mind');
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

      <!-- Atomic Island Appearance + Android 16 Native Controls -->
      <div class="grid grid-2">
        <section class="card stack" aria-labelledby="island-settings-title">
          <h2 id="island-settings-title" style="font-size:var(--text-xl)">Atomic Island &amp; Appearance</h2>

          <div class="field">
            <span class="field-label">Circadian theme</span>
            <div class="segmented" role="group" aria-label="Theme selection">
              <button type="button" data-set-theme="auto" aria-pressed="${currentTheme === 'auto'}">Auto</button>
              <button type="button" data-set-theme="day" aria-pressed="${currentTheme === 'day'}">Day Clarity</button>
              <button type="button" data-set-theme="evening" aria-pressed="${currentTheme === 'evening'}">Evening Rest</button>
            </div>
          </div>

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

          <hr class="divider">

          <div class="stack-sm">
            <span class="small" style="font-weight:600">Try Live Multi-Activity Morphing</span>
            <div class="cluster">
              <button type="button" class="btn btn-soft btn-sm" data-pillar="mind" data-demo-dual-study>Try Dual Island (Study + Detox)</button>
              <button type="button" class="btn btn-soft btn-sm" data-pillar="move" data-demo-dual-run>Try Run + Sleep Reminder</button>
              <button type="button" class="btn btn-ghost btn-sm" data-demo-toast>Preview Cutoff Toast</button>
            </div>
          </div>
        </section>

        <section class="card stack" data-android-slot aria-label="Android 16 native controls"></section>
      </div>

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
            ? `<span class="native-status-pill" data-granted="true">Installed · v${esc(androidInfo.appVersion || '1.0.0')}</span>`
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

  unsubPerm = bridge.onPermissionState(() => renderAndroidSection());
  unsubStore = store.subscribe((_s, reason) => {
    if (reason === 'session' || reason === 'today' || reason === 'checklist') {
      const pre = container.querySelector('[data-summary-pre]');
      if (pre) pre.textContent = buildWeeklySummaryText(store);
    }
  });

  return () => {
    if (unsubPerm) unsubPerm();
    if (unsubStore) unsubStore();
  };
}
