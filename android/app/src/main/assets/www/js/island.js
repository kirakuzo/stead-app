/**
 * Stead — OriginOS 6-style Atomic Island Engine.
 * Persistent obsidian floating capsule supporting:
 * - Idle life-rhythm pill with live clock & cutoff status
 * - Single live activity capsule with progress ring & mini-waveform
 * - Dual Split Capsule (OriginOS 6 multi-activity main pill + detached bubble)
 * - Smooth spring-animated expanded Atomic Card (Run / Study / Sleep / Detox)
 * - Inline 4-4-6 Breathing Orb, ambient audio toggles, post-session mood check
 * - Horizontal drag/swipe cycling + Android 16 Live Updates & Overlay sync
 */

import { store } from './store.js';
import { bridge } from './bridge.js';
import { audio } from './audio.js';

const PILLAR_FOR_TYPE = {
  run: 'move',
  study: 'mind',
  sleep: 'sleep',
  detox: 'detox',
};

const COLOR_HEX_FOR_PILLAR = {
  mind: '#1F6F63',
  move: '#C85A32',
  know: '#2E456B',
  sleep: '#4E5673',
  warm: '#B87A19',
  detox: '#3F6A3B',
};

const DETOX_MESSAGES = [
  'The urge peaks in 90 seconds, then passes.',
  'Notice the impulse without obeying it.',
  'Real life has quieter, deeper rewards.',
  'Your attention belongs to you today.',
];

const RING_CIRC = 2 * Math.PI * 9.5; // r=9.5 inside 24x24 viewBox
const BUBBLE_CIRC = 2 * Math.PI * 15; // r=15 inside 36x36 viewBox

const ICONS = {
  run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="4.5" r="2"/><path d="m7 21 3-6 2.5 2 1.5 4"/><path d="m10 15 2-4.5 3.5 1.5 2.5-2"/><path d="m8 10 3-2 2.5 2"/></svg>',
  study: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3"/></svg>',
  sleep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  detox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  warm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
  mind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>',
  move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 7-4-14-3 7H2"/></svg>',
  know: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTime(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatClock(now = new Date()) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function formatPace(sec, km) {
  if (!km || km < 0.05 || sec < 10) return '—';
  const paceSec = sec / km;
  const clamped = Math.min(1800, Math.max(150, paceSec));
  const m = Math.floor(clamped / 60);
  const s = Math.round(clamped % 60);
  return `${m}:${String(s).padStart(2, '0')} /km`;
}

function phaseToPillar(phaseKey) {
  if (phaseKey === 'restore') return 'sleep';
  if (phaseKey === 'live') return 'warm';
  if (phaseKey === 'morning') return 'detox';
  return 'mind';
}

function computeActivityView(act) {
  const targetSec = Number(act.targetSec) || 0;
  const elapsedSec = Math.max(0, Math.floor(act.elapsedSec));
  const hasCountdown = targetSec > 0 && (act.type === 'study' || act.type === 'detox' || (act.type === 'sleep' && act.mode === 'windDown'));
  const remainingSec = hasCountdown ? Math.max(0, targetSec - elapsedSec) : null;
  const progress = targetSec > 0 ? Math.min(1, elapsedSec / targetSec) : act.type === 'run' && act.targetKm > 0 ? Math.min(1, act.distanceKm / act.targetKm) : 0;

  let metricPrimary = formatTime(hasCountdown ? remainingSec : elapsedSec);
  let metricSecondary = act.status === 'paused' ? 'Paused' : '';

  if (act.type === 'run') {
    metricPrimary = formatTime(elapsedSec);
    metricSecondary = act.status === 'paused' ? 'Paused' : `${act.distanceKm.toFixed(2)} km`;
  } else if (act.type === 'study') {
    metricSecondary = act.phoneAway ? 'Phone away' : act.status === 'paused' ? 'Paused' : 'Deep focus';
  } else if (act.type === 'sleep') {
    metricSecondary = act.mode === 'windDown' ? 'Wind-down' : 'Resting';
  } else if (act.type === 'detox') {
    metricSecondary = `${act.urgesSurfed || 0} surfed`;
  }

  return {
    type: act.type,
    pillar: PILLAR_FOR_TYPE[act.type] || 'mind',
    colorHex: COLOR_HEX_FOR_PILLAR[PILLAR_FOR_TYPE[act.type] || 'mind'],
    label: act.label,
    subtitle: act.subtitle,
    status: act.status,
    elapsedSec,
    targetSec,
    remainingSec,
    progress,
    metricPrimary,
    metricSecondary,
    laps: act.laps || 0,
    distanceKm: Number((act.distanceKm || 0).toFixed(2)),
    steps: Math.round(act.steps || 0),
    pace: act.type === 'run' ? formatPace(elapsedSec, act.distanceKm) : '',
    urgesSurfed: act.urgesSurfed || 0,
  };
}

let stageEl = null;
let scrimEl = null;
let expanded = false;
let primaryType = null;
const activities = new Map(); // type -> state object
const subscribers = new Set();

let toastBanner = null; // { title, subtitle, pillar, timer }
let pendingFinishPrompt = null; // { type, score: 4 }
let breathingActive = false;
let breathingPhase = 'inhale';
let breathingTimer = null;
let breathingStepCount = 0;

let tickInterval = null;
let lastTickMs = 0;
let morphTimeout = null;
let gestureState = { startX: 0, startY: 0, active: false, swiped: false };
let lastSyncedTheme = 'day';
let lastStructureKey = '';

function getOrderedActive() {
  const list = Array.from(activities.values());
  if (!primaryType || !activities.has(primaryType)) {
    primaryType = list[0]?.type || null;
  }
  return list.sort((a, b) => (a.type === primaryType ? -1 : b.type === primaryType ? 1 : a.startedAt - b.startedAt));
}

function buildSnapshot() {
  const ordered = getOrderedActive().map(computeActivityView);
  const theme = document.documentElement.dataset.theme === 'evening' ? 'evening' : 'day';
  lastSyncedTheme = theme;
  return {
    updatedAt: Date.now(),
    primary: ordered[0]?.type || null,
    activeCount: ordered.length,
    expanded,
    theme,
    overlayEnabled: Boolean(store.getState().profile.androidOverlayEnabled),
    ambient: audio.getActiveSound(),
    activities: ordered,
  };
}

function pushToNativeAndSubscribers() {
  const snapshot = buildSnapshot();
  const nativePayload = {
    updatedAt: snapshot.updatedAt,
    primary: snapshot.primary,
    activeCount: snapshot.activeCount,
    theme: snapshot.theme,
    overlayEnabled: snapshot.overlayEnabled,
    ambient: snapshot.ambient,
    activities: snapshot.activities.map((a) => ({
      type: a.type,
      label: a.label,
      subtitle: a.subtitle,
      status: a.status,
      elapsedSec: a.elapsedSec,
      targetSec: a.targetSec,
      remainingSec: a.remainingSec,
      progress: Number(a.progress.toFixed(3)),
      metricPrimary: a.metricPrimary,
      metricSecondary: a.metricSecondary,
      colorHex: a.colorHex,
      laps: a.laps,
      distanceKm: a.distanceKm,
      steps: a.steps,
      pace: a.pace,
      urgesSurfed: a.urgesSurfed,
    })),
  };
  bridge.syncIsland(nativePayload);
  subscribers.forEach((fn) => {
    try {
      fn(snapshot);
    } catch (err) {
      console.error('[Stead island] subscriber error:', err);
    }
  });
}

let lastWidgetRefreshMs = 0;
function triggerWidgetRefresh(force = false) {
  const now = Date.now();
  if (!force && now - lastWidgetRefreshMs < 4000) return;
  lastWidgetRefreshMs = now;
  bridge.refreshWidget();
}

function ensureTickLoop() {
  if (tickInterval) return;
  lastTickMs = Date.now();
  tickInterval = window.setInterval(() => {
    const now = Date.now();
    const dt = Math.min(5, Math.max(0.1, (now - lastTickMs) / 1000));
    lastTickMs = now;

    let anyRunning = false;
    const completed = [];

    activities.forEach((act) => {
      if (act.status !== 'running') return;
      anyRunning = true;
      act.elapsedSec += dt;

      if (act.type === 'run' && !act.usingHardwareSteps) {
        // Gentle realistic cadence simulation for browser preview (~154 spm, ~0.78m stride)
        act.steps += dt * 2.57;
        act.distanceKm = act.steps * 0.00078;
      }

      if (
        act.targetSec > 0 &&
        (act.type === 'study' || act.type === 'detox' || (act.type === 'sleep' && act.mode === 'windDown')) &&
        act.elapsedSec >= act.targetSec
      ) {
        act.elapsedSec = act.targetSec;
        completed.push(act.type);
      }
    });

    if (completed.length > 0) {
      completed.forEach((type) => {
        const label = activities.get(type)?.label || type;
        island.stopActivity(type, { log: true, autoCompleted: true });
        audio.playChime('complete');
        bridge.triggerHaptic('success');
        island.pulseToast(`${label} complete`, 'Saved to your day — take a breath.', PILLAR_FOR_TYPE[type] || 'mind');
      });
      return;
    }

    updateLiveValues();
    if (anyRunning) {
      pushToNativeAndSubscribers();
    }
  }, 1000);
}

function stopBreathingLoop() {
  breathingActive = false;
  if (breathingTimer) {
    window.clearTimeout(breathingTimer);
    breathingTimer = null;
  }
}

function runBreathingStep() {
  if (!breathingActive) return;
  const seq = [
    { phase: 'inhale', label: 'Inhale gently… 4s', ms: 4000, chime: 'breatheIn' },
    { phase: 'hold', label: 'Hold softly… 4s', ms: 4000, chime: null },
    { phase: 'exhale', label: 'Exhale slowly… 6s', ms: 6000, chime: 'breatheOut' },
  ];
  const current = seq[breathingStepCount % seq.length];
  breathingStepCount += 1;
  breathingPhase = current.phase;

  const orb = stageEl?.querySelector('.breathing-orb');
  const lbl = stageEl?.querySelector('.breathing-phase-label');
  if (orb) {
    orb.dataset.phase = current.phase;
    orb.textContent = current.phase === 'inhale' ? 'Inhale' : current.phase === 'hold' ? 'Hold' : 'Exhale';
  }
  if (lbl) lbl.textContent = current.label;
  if (current.chime) audio.playChime(current.chime);
  if (current.phase === 'inhale') bridge.triggerHaptic('breathe');

  breathingTimer = window.setTimeout(runBreathingStep, current.ms);
}

function startBreathingLoop() {
  stopBreathingLoop();
  breathingActive = true;
  breathingStepCount = 0;
  runBreathingStep();
}

function renderRingSvg(progress, cls, r, circ, size) {
  const pct = Math.min(1, Math.max(0, Number(progress) || 0));
  const offset = circ * (1 - pct);
  const cx = size / 2;
  return `<svg class="${cls}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle class="island-ring-track" cx="${cx}" cy="${cx}" r="${r}"></circle>
    <circle class="island-ring-fill" cx="${cx}" cy="${cx}" r="${r}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
  </svg>`;
}

function getStructureKey() {
  const ordered = getOrderedActive();
  const ids = ordered.map((a) => `${a.type}:${a.status}:${a.phoneAway ? 1 : 0}`).join('|');
  const toastKey = toastBanner && !expanded ? `toast:${toastBanner.title}` : '';
  const finishKey = pendingFinishPrompt ? `fin:${pendingFinishPrompt.type}` : '';
  const breathKey = breathingActive && expanded && primaryType === 'sleep' ? 'br1' : 'br0';
  return `${expanded ? 'E' : 'C'}|${primaryType || 'none'}|${ids}|${toastKey}|${finishKey}|${breathKey}`;
}

function triggerMorphPop() {
  const cap = stageEl?.querySelector('.island-capsule');
  if (!cap) return;
  cap.classList.remove('is-morphing');
  void cap.offsetWidth;
  cap.classList.add('is-morphing');
  if (morphTimeout) window.clearTimeout(morphTimeout);
  morphTimeout = window.setTimeout(() => cap.classList.remove('is-morphing'), 400);
}

function renderCompactCluster(ordered) {
  if (toastBanner && !expanded) {
    const pillar = toastBanner.pillar || 'mind';
    return `<div class="island-cluster">
      <button type="button" class="island-capsule" data-state="toast" data-pillar="${esc(pillar)}" aria-expanded="false" aria-label="${esc(toastBanner.title)}">
        <span class="island-cutout-dot" aria-hidden="true"></span>
        <span class="island-icon">${ICONS[pillar] || ICONS.check}</span>
        <span class="island-toast-copy">
          <span class="island-toast-title">${esc(toastBanner.title)}</span>
          ${toastBanner.subtitle ? `<span class="island-toast-sub">${esc(toastBanner.subtitle)}</span>` : ''}
        </span>
      </button>
    </div>`;
  }

  if (ordered.length === 0) {
    const cutoff = store.getWorkCutoffInfo();
    const pillar = phaseToPillar(cutoff.phaseKey);
    return `<div class="island-cluster">
      <button type="button" class="island-capsule" data-state="idle" data-pillar="${pillar}" aria-expanded="false" aria-label="Open Atomic Island quick launcher">
        <span class="island-cutout-dot" aria-hidden="true"></span>
        <span class="island-dot" aria-hidden="true"></span>
        <span class="island-label" data-live="idle-phase">${esc(cutoff.phaseLabel)}</span>
        <span class="island-sep" aria-hidden="true"></span>
        <span class="island-meta-muted" data-live="idle-clock">${esc(formatClock())}</span>
        <span class="island-meta" data-live="idle-cutoff">${esc(cutoff.shortLabel)}</span>
      </button>
    </div>`;
  }

  const primary = computeActivityView(ordered[0]);
  const waveCls = primary.status === 'running' ? 'island-wave is-active' : 'island-wave';
  let bubbleHtml = '';

  if (ordered.length >= 2) {
    const next = computeActivityView(ordered[1]);
    const extraCount = ordered.length > 2 ? `+${ordered.length - 2}` : '';
    const bubbleIconSvg = (ICONS[next.type] || ICONS.mind).replace('<svg ', '<svg class="bubble-icon" ');
    bubbleHtml = `<button type="button" class="island-bubble" data-pillar="${next.pillar}" data-island-swap="${next.type}" aria-label="Switch to ${esc(next.label)}" title="Switch to ${esc(next.label)}">
      ${renderRingSvg(next.progress, 'bubble-ring', 15, BUBBLE_CIRC, 36)}
      ${bubbleIconSvg}
      ${extraCount ? `<span class="island-bubble-count" aria-hidden="true">${extraCount}</span>` : ''}
    </button>`;
  }

  return `<div class="island-cluster">
    <button type="button" class="island-capsule" data-state="single" data-pillar="${primary.pillar}" aria-expanded="false" aria-label="${esc(`${primary.label} ${primary.metricPrimary}. Tap to expand.`)}">
      <span class="island-cutout-dot" aria-hidden="true"></span>
      ${renderRingSvg(primary.progress || 0.08, 'island-ring', 9.5, RING_CIRC, 24)}
      <span class="island-label" data-live="primary-label">${esc(primary.label)}</span>
      <span class="island-sep" aria-hidden="true"></span>
      <span class="island-meta" data-live="primary-metric">${esc(primary.metricPrimary)}</span>
      <span class="${waveCls}" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
    </button>
    ${bubbleHtml}
  </div>`;
}

function renderIdleCard() {
  const cutoff = store.getWorkCutoffInfo();
  const pillar = phaseToPillar(cutoff.phaseKey);
  return `<section class="island-card" data-pillar="${pillar}" role="dialog" aria-modal="false" aria-label="Atomic Island quick launcher">
    <div class="island-grabber" aria-hidden="true"></div>
    <div class="island-card-head">
      <div class="island-card-title-group">
        <span class="island-card-badge">${ICONS[pillar] || ICONS.warm}</span>
        <div>
          <div class="island-card-title">${esc(cutoff.phaseLabel)}</div>
          <div class="island-card-subtitle" data-live="idle-detail">${esc(cutoff.label)}</div>
        </div>
      </div>
      <button type="button" class="island-btn-icon" data-island-close aria-label="Collapse Atomic Island">×</button>
    </div>

    <div class="island-launch-grid">
      <button type="button" class="island-launch-tile" data-island-launch="run" style="--island-accent: var(--island-move)">
        <span class="tile-icon">${ICONS.run}</span>
        <span>
          <span class="tile-title" style="display:block">Move / Run</span>
          <span class="tile-sub">Live pace & steps</span>
        </span>
      </button>
      <button type="button" class="island-launch-tile" data-island-launch="study" style="--island-accent: var(--island-mind)">
        <span class="tile-icon">${ICONS.study}</span>
        <span>
          <span class="tile-title" style="display:block">Deep Study</span>
          <span class="tile-sub">25m + ambient audio</span>
        </span>
      </button>
      <button type="button" class="island-launch-tile" data-island-launch="sleep" style="--island-accent: var(--island-sleep)">
        <span class="tile-icon">${ICONS.sleep}</span>
        <span>
          <span class="tile-title" style="display:block">Sleep Rest</span>
          <span class="tile-sub">4-4-6 breathing orb</span>
        </span>
      </button>
      <button type="button" class="island-launch-tile" data-island-launch="detox" style="--island-accent: var(--island-detox)">
        <span class="tile-icon">${ICONS.detox}</span>
        <span>
          <span class="tile-title" style="display:block">Detox Shield</span>
          <span class="tile-sub">30m phone-free</span>
        </span>
      </button>
    </div>

    <div class="island-actions">
      <button type="button" class="island-btn" data-island-dual-demo>Try Dual Island</button>
      <button type="button" class="island-btn" data-island-close>Close</button>
    </div>
  </section>`;
}

function renderFinishPrompt(primary) {
  const isSleep = primary.type === 'sleep';
  const promptText = isSleep
    ? 'How rested do you feel this morning?'
    : primary.type === 'run'
      ? 'How refreshed does your mind feel?'
      : 'How calm and clear did that session feel?';
  const score = pendingFinishPrompt?.score || 4;
  return `<section class="island-card" data-pillar="${primary.pillar}" role="dialog" aria-modal="false" aria-label="Finish session">
    <div class="island-grabber" aria-hidden="true"></div>
    <div class="island-card-head">
      <div class="island-card-title-group">
        <span class="island-card-badge">${ICONS[primary.type] || ICONS.check}</span>
        <div>
          <div class="island-card-title">Log ${esc(primary.label)}</div>
          <div class="island-card-subtitle">${esc(promptText)}</div>
        </div>
      </div>
      <button type="button" class="island-btn-icon" data-island-cancel-finish aria-label="Back">×</button>
    </div>
    <div class="island-stats-grid" style="grid-template-columns: repeat(5, minmax(0, 1fr));">
      ${[1, 2, 3, 4, 5]
        .map(
          (n) => `<button type="button" class="island-btn ${score === n ? 'island-btn-primary' : ''}" style="min-block-size:44px;padding-inline:0" data-island-score="${n}" aria-pressed="${score === n}">${n}</button>`,
        )
        .join('')}
    </div>
    <div class="island-actions">
      <button type="button" class="island-btn" data-island-cancel-finish>Keep going</button>
      <button type="button" class="island-btn island-btn-primary" data-island-confirm-finish>Save &amp; Finish</button>
    </div>
  </section>`;
}

function renderActiveCard(ordered) {
  const primary = computeActivityView(ordered[0]);
  if (pendingFinishPrompt && pendingFinishPrompt.type === primary.type) {
    return renderFinishPrompt(primary);
  }

  const switcherHtml = ordered.length >= 2
    ? `<div class="island-switcher" role="tablist" aria-label="Active sessions">
        ${ordered
          .map((item) => {
            const view = computeActivityView(item);
            const selected = item.type === primary.type;
            return `<button type="button" role="tab" class="island-switch-pill" style="--island-accent: var(--island-${view.pillar})" data-island-swap="${view.type}" aria-selected="${selected}">
              <span data-live="tab-label-${view.type}">${esc(view.type.charAt(0).toUpperCase() + view.type.slice(1))}</span>
              <span>·</span>
              <span class="mono" data-live="tab-metric-${view.type}">${esc(view.metricPrimary)}</span>
            </button>`;
          })
          .join('')}
      </div>`
    : '';

  let bodyExtra = '';
  let actionsHtml = '';
  const paused = primary.status === 'paused';

  if (primary.type === 'run') {
    bodyExtra = `<div class="island-stats-grid">
      <div class="island-stat"><span class="island-stat-val" data-live="run-km">${primary.distanceKm.toFixed(2)} km</span><span class="island-stat-key">Distance</span></div>
      <div class="island-stat"><span class="island-stat-val" data-live="run-pace">${esc(primary.pace)}</span><span class="island-stat-key">Pace</span></div>
      <div class="island-stat"><span class="island-stat-val" data-live="run-steps">${primary.steps}</span><span class="island-stat-key">Steps · <span data-live="run-laps">${primary.laps}</span> lap</span></div>
    </div>`;
    actionsHtml = `
      <button type="button" class="island-btn" data-island-action="toggle">${paused ? 'Resume' : 'Pause'}</button>
      <button type="button" class="island-btn" data-island-action="lap">Lap</button>
      <button type="button" class="island-btn island-btn-primary" data-island-action="prompt-finish">Finish</button>
    `;
  } else if (primary.type === 'study') {
    const activeSound = audio.getActiveSound();
    const soundBtns = [
      ['none', 'Off'],
      ['brownNoise', 'Brown'],
      ['softRain', 'Rain'],
      ['forestWind', 'Wind'],
    ]
      .map(
        ([key, label]) =>
          `<button type="button" class="island-audio-btn" data-island-audio="${key}" aria-pressed="${activeSound === key}">${label}</button>`,
      )
      .join('');
    bodyExtra = `<div class="island-audio-row" role="group" aria-label="Ambient soundscape">${soundBtns}</div>`;
    actionsHtml = `
      <button type="button" class="island-btn" data-island-action="toggle">${paused ? 'Resume' : 'Pause'}</button>
      <button type="button" class="island-btn" data-island-action="plus5m">+5 min</button>
      <button type="button" class="island-btn island-btn-primary" data-island-action="finish">Finish</button>
    `;
  } else if (primary.type === 'sleep') {
    bodyExtra = `<div class="breathing-stage">
      <button type="button" class="breathing-orb" data-phase="${breathingActive ? breathingPhase : 'exhale'}" data-island-breath aria-label="Toggle 4-4-6 breathing guide">
        ${breathingActive ? (breathingPhase === 'inhale' ? 'Inhale' : breathingPhase === 'hold' ? 'Hold' : 'Exhale') : 'Breathe'}
      </button>
      <span class="breathing-phase-label">${breathingActive ? 'Following 4-4-6 rhythm…' : 'Tap orb for 4-4-6 calm breathing'}</span>
    </div>`;
    actionsHtml = `
      <button type="button" class="island-btn" data-island-action="toggle">${paused ? 'Resume' : 'Pause'}</button>
      <button type="button" class="island-btn" data-island-breath>${breathingActive ? 'Stop Orb' : '4-4-6 Orb'}</button>
      <button type="button" class="island-btn island-btn-primary" data-island-action="prompt-finish">Wake &amp; Log</button>
    `;
  } else {
    const msg = DETOX_MESSAGES[primary.urgesSurfed % DETOX_MESSAGES.length];
    bodyExtra = `<div class="island-stats-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr));">
      <div class="island-stat"><span class="island-stat-val" data-live="detox-urges">${primary.urgesSurfed}</span><span class="island-stat-key">Urges surfed</span></div>
      <div class="island-stat"><span class="island-stat-val" data-live="detox-elapsed">${formatTime(primary.elapsedSec)}</span><span class="island-stat-key">Phone-free</span></div>
    </div>
    <p style="font-size:0.78rem;color:var(--island-ink-muted);line-height:1.4;">${esc(msg)}</p>`;
    actionsHtml = `
      <button type="button" class="island-btn" data-island-action="toggle">${paused ? 'Resume' : 'Pause'}</button>
      <button type="button" class="island-btn" data-island-action="urge">+1 Surfed</button>
      <button type="button" class="island-btn island-btn-primary" data-island-action="finish">Complete</button>
    `;
  }

  return `<section class="island-card" data-pillar="${primary.pillar}" role="dialog" aria-modal="false" aria-label="${esc(primary.label)} controls">
    <div class="island-grabber" aria-hidden="true"></div>
    <div class="island-card-head">
      <div class="island-card-title-group">
        <span class="island-card-badge">${ICONS[primary.type] || ICONS.mind}</span>
        <div>
          <div class="island-card-title">${esc(primary.label)}</div>
          <div class="island-card-subtitle">${esc(primary.subtitle)}</div>
        </div>
      </div>
      <button type="button" class="island-btn-icon" data-island-close aria-label="Collapse Atomic Island">×</button>
    </div>

    ${switcherHtml}

    <div class="island-hero-row">
      <div class="island-timer" data-live="card-timer">${esc(primary.metricPrimary)}</div>
      <span class="island-status-tag" data-live="card-tag">${esc(primary.metricSecondary)}</span>
    </div>

    <div class="island-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(primary.progress * 100)}">
      <div class="island-progress-fill" data-live="card-progress" style="inline-size: ${Math.max(primary.progress > 0 ? 3 : 0, Math.round(primary.progress * 100))}%;"></div>
    </div>

    ${bodyExtra}

    <div class="island-actions">${actionsHtml}</div>
  </section>`;
}

function renderStructure(forceMorph = false) {
  if (!stageEl) return;
  const ordered = getOrderedActive();
  const nextKey = getStructureKey();
  if (!forceMorph && nextKey === lastStructureKey) {
    updateLiveValues();
    return;
  }
  lastStructureKey = nextKey;

  stageEl.dataset.expanded = expanded ? 'true' : 'false';
  scrimEl?.classList.toggle('is-open', expanded);

  if (expanded) {
    stageEl.innerHTML = ordered.length === 0 ? renderIdleCard() : renderActiveCard(ordered);
    bindExpandedEvents();
  } else {
    stageEl.innerHTML = renderCompactCluster(ordered);
    bindCompactEvents();
    if (forceMorph) triggerMorphPop();
  }
}

function updateLiveValues() {
  if (!stageEl) return;
  const ordered = getOrderedActive();

  if (ordered.length === 0) {
    const cutoff = store.getWorkCutoffInfo();
    const idlePhase = stageEl.querySelector('[data-live="idle-phase"]');
    const idleClock = stageEl.querySelector('[data-live="idle-clock"]');
    const idleCutoff = stageEl.querySelector('[data-live="idle-cutoff"]');
    const idleDetail = stageEl.querySelector('[data-live="idle-detail"]');
    if (idlePhase) idlePhase.textContent = cutoff.phaseLabel;
    if (idleClock) idleClock.textContent = formatClock();
    if (idleCutoff) idleCutoff.textContent = cutoff.shortLabel;
    if (idleDetail) idleDetail.textContent = cutoff.label;
    return;
  }

  const primary = computeActivityView(ordered[0]);

  if (!expanded) {
    const metricEl = stageEl.querySelector('[data-live="primary-metric"]');
    const labelEl = stageEl.querySelector('[data-live="primary-label"]');
    const fill = stageEl.querySelector('.island-capsule .island-ring-fill');
    if (metricEl) metricEl.textContent = primary.metricPrimary;
    if (labelEl) labelEl.textContent = primary.label;
    if (fill) fill.setAttribute('stroke-dashoffset', (RING_CIRC * (1 - (primary.progress || 0.08))).toFixed(1));

    if (ordered.length >= 2) {
      const next = computeActivityView(ordered[1]);
      const bFill = stageEl.querySelector('.island-bubble .island-ring-fill');
      if (bFill) bFill.setAttribute('stroke-dashoffset', (BUBBLE_CIRC * (1 - next.progress)).toFixed(1));
    }
    return;
  }

  const timerEl = stageEl.querySelector('[data-live="card-timer"]');
  const tagEl = stageEl.querySelector('[data-live="card-tag"]');
  const progEl = stageEl.querySelector('[data-live="card-progress"]');
  if (timerEl) timerEl.textContent = primary.metricPrimary;
  if (tagEl) tagEl.textContent = primary.metricSecondary;
  if (progEl) {
    const pct = Math.max(primary.progress > 0 ? 3 : 0, Math.round(primary.progress * 100));
    progEl.style.inlineSize = `${pct}%`;
    progEl.parentElement?.setAttribute('aria-valuenow', String(Math.round(primary.progress * 100)));
  }

  ordered.forEach((item) => {
    const tabM = stageEl.querySelector(`[data-live="tab-metric-${item.type}"]`);
    if (tabM) tabM.textContent = computeActivityView(item).metricPrimary;
  });

  if (primary.type === 'run') {
    const km = stageEl.querySelector('[data-live="run-km"]');
    const pace = stageEl.querySelector('[data-live="run-pace"]');
    const steps = stageEl.querySelector('[data-live="run-steps"]');
    const laps = stageEl.querySelector('[data-live="run-laps"]');
    if (km) km.textContent = `${primary.distanceKm.toFixed(2)} km`;
    if (pace) pace.textContent = primary.pace;
    if (steps) steps.textContent = String(primary.steps);
    if (laps) laps.textContent = String(primary.laps);
  } else if (primary.type === 'detox') {
    const urges = stageEl.querySelector('[data-live="detox-urges"]');
    const el = stageEl.querySelector('[data-live="detox-elapsed"]');
    if (urges) urges.textContent = String(primary.urgesSurfed);
    if (el) el.textContent = formatTime(primary.elapsedSec);
  }
}

function bindCompactEvents() {
  const cap = stageEl.querySelector('.island-capsule');
  if (cap) {
    cap.addEventListener('pointerdown', (e) => {
      gestureState = { startX: e.clientX, startY: e.clientY, active: true, swiped: false };
    });
    cap.addEventListener('pointermove', (e) => {
      if (!gestureState.active) return;
      const dx = e.clientX - gestureState.startX;
      const dy = e.clientY - gestureState.startY;
      if (activities.size >= 2 && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
        gestureState.swiped = true;
        gestureState.active = false;
        island.cyclePrimary();
      }
    });
    cap.addEventListener('pointerup', () => {
      gestureState.active = false;
    });
    cap.addEventListener('pointercancel', () => {
      gestureState.active = false;
    });
    cap.addEventListener('click', () => {
      if (gestureState.swiped) {
        gestureState.swiped = false;
        return;
      }
      bridge.triggerHaptic('light');
      island.expand();
    });
  }

  const bubble = stageEl.querySelector('[data-island-swap]');
  if (bubble) {
    bubble.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = bubble.dataset.islandSwap;
      primaryType = target;
      bridge.triggerHaptic('light');
      renderStructure(true);
      pushToNativeAndSubscribers();
    });
  }
}

function bindExpandedEvents() {
  stageEl.querySelectorAll('[data-island-close]').forEach((btn) => {
    btn.addEventListener('click', () => island.collapse());
  });

  stageEl.querySelectorAll('[data-island-swap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.islandSwap;
      if (activities.has(next)) {
        if (next !== 'sleep') stopBreathingLoop();
        primaryType = next;
        pendingFinishPrompt = null;
        bridge.triggerHaptic('light');
        renderStructure(true);
        pushToNativeAndSubscribers();
      }
    });
  });

  stageEl.querySelectorAll('[data-island-launch]').forEach((tile) => {
    tile.addEventListener('click', () => {
      const type = tile.dataset.islandLaunch;
      if (type === 'study') {
        const firstSkill = store.getActiveSkills()[0];
        island.startActivity('study', {
          label: firstSkill ? firstSkill.name : 'Deep Focus',
          skillId: firstSkill?.id || null,
          targetSec: 1500,
          phoneAway: false,
        });
      } else if (type === 'run') {
        island.startActivity('run', { label: 'Easy Run', targetKm: store.getState().profile.dailyGoals.runKm || 4 });
      } else if (type === 'sleep') {
        island.startActivity('sleep', { label: 'Evening Wind-Down', mode: 'windDown', targetSec: 0 });
        startBreathingLoop();
      } else if (type === 'detox') {
        island.startActivity('detox', { label: 'Phone-Free Shield', targetSec: 1800 });
      }
      renderStructure(true);
    });
  });

  stageEl.querySelector('[data-island-dual-demo]')?.addEventListener('click', () => {
    const firstSkill = store.getActiveSkills()[0];
    island.startActivity('study', {
      label: firstSkill ? firstSkill.name : 'Deep Focus',
      skillId: firstSkill?.id || null,
      targetSec: 1500,
      phoneAway: true,
    });
    island.collapse();
    island.pulseToast('Dual Island active', 'Tap bubble or swipe pill to switch', 'mind');
  });

  stageEl.querySelectorAll('[data-island-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.islandAction;
      const type = primaryType;
      if (!type) return;
      if (action === 'toggle') island.toggleActivity(type);
      else if (action === 'lap') island.lapRun();
      else if (action === 'plus5m') island.addStudyTime(300);
      else if (action === 'urge') island.recordUrgeSurfed();
      else if (action === 'prompt-finish') {
        pendingFinishPrompt = { type, score: 4 };
        renderStructure(false);
      } else if (action === 'finish') {
        island.stopActivity(type, { log: true });
      }
    });
  });

  stageEl.querySelectorAll('[data-island-audio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sound = btn.dataset.islandAudio;
      audio.playSoundscape(sound);
      bridge.triggerHaptic('light');
      stageEl.querySelectorAll('[data-island-audio]').forEach((b) => {
        b.setAttribute('aria-pressed', b.dataset.islandAudio === sound ? 'true' : 'false');
      });
      pushToNativeAndSubscribers();
    });
  });

  stageEl.querySelectorAll('[data-island-breath]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (breathingActive) stopBreathingLoop();
      else startBreathingLoop();
      renderStructure(false);
    });
  });

  stageEl.querySelectorAll('[data-island-score]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!pendingFinishPrompt) return;
      pendingFinishPrompt.score = Number(btn.dataset.islandScore) || 4;
      stageEl.querySelectorAll('[data-island-score]').forEach((b) => {
        const active = Number(b.dataset.islandScore) === pendingFinishPrompt.score;
        b.classList.toggle('island-btn-primary', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    });
  });

  stageEl.querySelector('[data-island-cancel-finish]')?.addEventListener('click', () => {
    pendingFinishPrompt = null;
    renderStructure(false);
  });

  stageEl.querySelector('[data-island-confirm-finish]')?.addEventListener('click', () => {
    if (!pendingFinishPrompt) return;
    const { type, score } = pendingFinishPrompt;
    pendingFinishPrompt = null;
    const meta = type === 'sleep' ? { quality: score, morningEnergy: score } : { moodAfter: score };
    island.stopActivity(type, { log: true, meta });
  });
}

export const island = {
  mount(rootEl, scrimElement) {
    stageEl = rootEl;
    scrimEl = scrimElement;

    scrimEl?.addEventListener('click', () => island.collapse());

    // Inbound Android 16 notification / floating overlay actions
    bridge.onAction((type, action) => {
      if (action === 'open') {
        island.expand(activities.has(type) ? type : undefined);
        return;
      }
      if (action === 'back') {
        if (expanded) island.collapse();
        return;
      }
      if (!activities.has(type)) return;
      if (action === 'pause') island.pauseActivity(type);
      else if (action === 'resume') island.resumeActivity(type);
      else if (action === 'toggle') island.toggleActivity(type);
      else if (action === 'lap' && type === 'run') island.lapRun();
      else if (action === 'plus5m') island.addActivityTime(type, 300);
      else if (action === 'stop' || action === 'finish') island.stopActivity(type, { log: true });
    });

    // Real hardware step counter updates from Android StepTracker.kt
    bridge.onStepUpdate((steps, distanceKm) => {
      const run = activities.get('run');
      if (!run) return;
      run.usingHardwareSteps = true;
      run.steps = Math.max(run.steps, steps);
      run.distanceKm = Math.max(run.distanceKm, distanceKm);
      updateLiveValues();
      pushToNativeAndSubscribers();
    });

    // Register Android back press handler to collapse island first
    bridge.registerBackHandler(() => {
      if (expanded) {
        island.collapse();
        return true;
      }
      return false;
    });

    // Inbound widget / Quick Settings tile / background service island launches
    bridge.onIslandStateChange((evt) => {
      if (!evt || typeof evt !== 'object') return;
      if (evt.action === 'start' && ['run', 'study', 'sleep', 'detox'].includes(evt.type)) {
        island.startActivity(evt.type, {
          label: evt.label || undefined,
          targetSec: Number(evt.targetSec) || undefined,
          targetKm: Number(evt.targetKm) || undefined,
          phoneAway: Boolean(evt.phoneAway),
          reset: true,
        });
      } else if (evt.action === 'stop' && evt.type === 'all') {
        island.stopAllActivities({ log: true });
      } else if (evt.action === 'stop' && evt.type) {
        island.stopActivity(evt.type, { log: true });
      } else if (evt.action === 'pause' && evt.type) {
        island.pauseActivity(evt.type);
      } else if (evt.action === 'resume' && evt.type) {
        island.resumeActivity(evt.type);
      }
    });

    // Apply initial cutout simulator preference & push native island config
    this.setPreviewMode(Boolean(store.getState().profile.islandPreviewMode), false);
    bridge.setIslandConfig(this.getConfig());

    // Watch profile changes that affect native overlay / preview mode / theme / calibration
    store.subscribe((_state, reason) => {
      if (reason === 'profile' || reason === 'reset' || reason === 'import' || reason === 'islandConfig') {
        this.setPreviewMode(Boolean(store.getState().profile.islandPreviewMode), false);
        bridge.setIslandConfig(this.getConfig());
        updateLiveValues();
        pushToNativeAndSubscribers();
      }
    });

    ensureTickLoop();
    renderStructure(false);
    pushToNativeAndSubscribers();
  },

  startActivity(type, opts = {}) {
    if (!['run', 'study', 'sleep', 'detox'].includes(type)) return null;
    toastBanner = null;
    pendingFinishPrompt = null;

    const existing = activities.get(type);
    const base = {
      type,
      label: opts.label || (type === 'run' ? 'Easy Run' : type === 'study' ? 'Deep Focus' : type === 'sleep' ? 'Evening Rest' : 'Phone-Free Shield'),
      subtitle: opts.subtitle || '',
      status: 'running',
      elapsedSec: opts.reset ? 0 : existing?.elapsedSec || 0,
      targetSec: Number(opts.targetSec) || (type === 'study' ? 1500 : type === 'detox' ? 1800 : 0),
      targetKm: Number(opts.targetKm) || 0,
      skillId: opts.skillId || null,
      mode: opts.mode || (type === 'sleep' ? 'windDown' : 'run'),
      phoneAway: Boolean(opts.phoneAway),
      laps: existing?.laps || 0,
      distanceKm: opts.reset ? 0 : existing?.distanceKm || 0,
      steps: opts.reset ? 0 : existing?.steps || 0,
      usingHardwareSteps: existing?.usingHardwareSteps || false,
      urgesSurfed: Number(opts.urgesSurfed) || existing?.urgesSurfed || 0,
      startedAt: existing?.startedAt || Date.now(),
    };

    if (!base.subtitle) {
      if (type === 'run') base.subtitle = `${base.mode === 'walk' ? 'Brisk walk' : 'Outdoor pace'} · Keep it conversational`;
      else if (type === 'study') base.subtitle = base.phoneAway ? 'Deep focus · Phone away' : 'Unhurried skill building';
      else if (type === 'sleep') base.subtitle = base.mode === 'windDown' ? 'Softening the evening' : 'Restorative overnight sleep';
      else base.subtitle = 'Reclaiming your attention';
    }

    activities.set(type, base);
    primaryType = type;

    if (type === 'study' && opts.ambient && opts.ambient !== 'none') {
      audio.playSoundscape(opts.ambient);
    }

    // Dual Split Capsule synergy: Study with "Phone Away" auto-pairs a Detox Shield!
    if (type === 'study' && opts.phoneAway && !activities.has('detox')) {
      activities.set('detox', {
        type: 'detox',
        label: 'Phone-Free Shield',
        subtitle: 'Paired with Deep Study',
        status: 'running',
        elapsedSec: 0,
        targetSec: base.targetSec || 1500,
        targetKm: 0,
        skillId: null,
        mode: 'shield',
        phoneAway: true,
        laps: 0,
        distanceKm: 0,
        steps: 0,
        usingHardwareSteps: false,
        urgesSurfed: 0,
        startedAt: Date.now() + 1,
      });
    }

    audio.playChime('start');
    bridge.triggerHaptic('light');
    ensureTickLoop();
    renderStructure(true);
    pushToNativeAndSubscribers();
    triggerWidgetRefresh(true);
    return computeActivityView(base);
  },

  pauseActivity(type) {
    const act = activities.get(type);
    if (!act || act.status === 'paused') return;
    act.status = 'paused';
    audio.playChime('pause');
    bridge.triggerHaptic('light');
    renderStructure(false);
    pushToNativeAndSubscribers();
  },

  resumeActivity(type) {
    const act = activities.get(type);
    if (!act || act.status === 'running') return;
    act.status = 'running';
    lastTickMs = Date.now();
    audio.playChime('start');
    bridge.triggerHaptic('light');
    renderStructure(false);
    pushToNativeAndSubscribers();
  },

  toggleActivity(type) {
    const act = activities.get(type);
    if (!act) return;
    if (act.status === 'running') this.pauseActivity(type);
    else this.resumeActivity(type);
  },

  lapRun() {
    const run = activities.get('run');
    if (!run) return;
    run.laps += 1;
    bridge.triggerHaptic('medium');
    audio.playChime('soft');
    updateLiveValues();
    pushToNativeAndSubscribers();
    this.pulseToast(`Lap ${run.laps} marked`, `${run.distanceKm.toFixed(2)} km · ${formatPace(run.elapsedSec, run.distanceKm)}`, 'move');
  },

  addActivityTime(type, extraSec = 300) {
    const act = activities.get(type);
    if (!act || act.type === 'run') return false;
    if (act.type === 'sleep' && act.targetSec <= 0) return false;
    act.targetSec = (act.targetSec || Math.ceil(act.elapsedSec)) + Math.max(60, Number(extraSec) || 300);
    bridge.triggerHaptic('light');
    updateLiveValues();
    pushToNativeAndSubscribers();
    return true;
  },

  addStudyTime(extraSec = 300) {
    return this.addActivityTime('study', extraSec);
  },

  recordUrgeSurfed() {
    store.incrementToday('brainrotUrgesSurfed', 1);
    const detox = activities.get('detox');
    if (detox) {
      detox.urgesSurfed += 1;
    }
    audio.playChime('complete');
    bridge.triggerHaptic('success');
    renderStructure(false);
    pushToNativeAndSubscribers();
    this.pulseToast('Urge surfed', 'Notice how quickly that wave faded.', 'detox');
  },

  stopActivity(type, { log = true, meta = {}, autoCompleted = false } = {}) {
    const act = activities.get(type);
    if (!act) return null;
    if (type === 'sleep') stopBreathingLoop();
    if (type === 'study' && audio.getActiveSound() !== 'none') audio.stopSoundscape();

    const snapshot = computeActivityView(act);
    activities.delete(type);
    pendingFinishPrompt = null;

    if (log && act.elapsedSec >= 10) {
      const mergedMeta = {
        ...meta,
        ...(type === 'run' ? { distanceKm: snapshot.distanceKm, pace: snapshot.pace, steps: snapshot.steps, laps: snapshot.laps } : {}),
        ...(type === 'study' ? { skillId: act.skillId, phoneAway: act.phoneAway, ambient: audio.getActiveSound() } : {}),
        ...(type === 'detox' ? { urgesSurfed: snapshot.urgesSurfed } : {}),
      };
      store.logSession({
        type,
        label: act.label,
        durationSec: Math.round(act.elapsedSec),
        meta: mergedMeta,
      });
      if (!autoCompleted) {
        audio.playChime('complete');
        bridge.triggerHaptic('success');
      }
    }

    const remaining = getOrderedActive();
    primaryType = remaining[0]?.type || null;
    if (remaining.length === 0) expanded = false;

    renderStructure(true);
    pushToNativeAndSubscribers();
    triggerWidgetRefresh(true);
    if (log && !autoCompleted && act.elapsedSec >= 10) {
      this.pulseToast(`${snapshot.label} saved`, 'A quiet win added to today.', snapshot.pillar);
    }
    return snapshot;
  },

  stopAllActivities({ log = true } = {}) {
    const keys = Array.from(activities.keys());
    if (keys.length === 0) return [];
    const activeSound = audio.getActiveSound();
    stopBreathingLoop();
    if (activeSound !== 'none') audio.stopSoundscape();

    const stopped = [];
    let loggedCount = 0;
    keys.forEach((type) => {
      const act = activities.get(type);
      if (!act) return;
      const snapshot = computeActivityView(act);
      stopped.push(snapshot);
      if (log && act.elapsedSec >= 10) {
        const mergedMeta = {
          ...(type === 'run' ? { distanceKm: snapshot.distanceKm, pace: snapshot.pace, steps: snapshot.steps, laps: snapshot.laps } : {}),
          ...(type === 'study' ? { skillId: act.skillId, phoneAway: act.phoneAway, ambient: activeSound } : {}),
          ...(type === 'detox' ? { urgesSurfed: snapshot.urgesSurfed } : {}),
        };
        store.logSession({
          type,
          label: act.label,
          durationSec: Math.round(act.elapsedSec),
          meta: mergedMeta,
        });
        loggedCount += 1;
      }
    });

    activities.clear();
    pendingFinishPrompt = null;
    primaryType = null;
    expanded = false;

    if (loggedCount > 0) {
      audio.playChime('complete');
      bridge.triggerHaptic('success');
    }

    renderStructure(true);
    pushToNativeAndSubscribers();
    triggerWidgetRefresh(true);
    if (loggedCount > 0) {
      this.pulseToast(
        loggedCount > 1 ? `${loggedCount} sessions saved` : `${stopped[0].label} saved`,
        'Clean stop — ready whenever you are.',
        stopped[0]?.pillar || 'mind',
      );
    }
    return stopped;
  },

  expand(type) {
    if (type && activities.has(type)) primaryType = type;
    toastBanner = null;
    expanded = true;
    renderStructure(true);
    pushToNativeAndSubscribers();
  },

  collapse() {
    if (!expanded) return;
    expanded = false;
    pendingFinishPrompt = null;
    renderStructure(true);
    pushToNativeAndSubscribers();
  },

  cyclePrimary() {
    const ordered = getOrderedActive();
    if (ordered.length < 2) return;
    primaryType = ordered[1].type;
    if (primaryType !== 'sleep') stopBreathingLoop();
    bridge.triggerHaptic('light');
    renderStructure(true);
    pushToNativeAndSubscribers();
  },

  setPreviewMode(enabled, persist = true) {
    const flag = Boolean(enabled);
    document.body.dataset.phonePreview = flag ? 'true' : 'false';
    if (persist) {
      store.updateProfile({ islandPreviewMode: flag });
    }
  },

  getConfig() {
    const cfg = store.getState().profile.islandConfig || {};
    return {
      yOffsetDp: Number(cfg.yOffsetDp) || 0,
      cameraGapDp: cfg.cameraGapDp !== undefined ? Number(cfg.cameraGapDp) : 38,
      widthScale: Number(cfg.widthScale) || 1.0,
      idlePillEnabled: cfg.idlePillEnabled !== false,
      brainrotNudge: cfg.brainrotNudge !== false,
      liveUpdateEnabled: cfg.liveUpdateEnabled !== false,
      islandMode: ['auto', 'origin', 'liveupdate', 'overlay', 'both'].includes(cfg.islandMode) ? cfg.islandMode : 'auto',
      originIslandTemplate: ['auto', 'progress', 'rhythm', 'capsule', 'text_icon'].includes(cfg.originIslandTemplate) ? cfg.originIslandTemplate : 'auto',
    };
  },

  setConfig(patch = {}) {
    const next = store.updateIslandConfig(patch);
    bridge.setIslandConfig(next);
    return next;
  },

  pulseToast(title, subtitle = '', colorKey = 'mind') {
    if (toastBanner?.timer) window.clearTimeout(toastBanner.timer);
    const pillar = ['mind', 'move', 'know', 'sleep', 'warm', 'detox'].includes(colorKey) ? colorKey : 'mind';
    const timer = window.setTimeout(() => {
      toastBanner = null;
      renderStructure(true);
    }, 3400);
    toastBanner = { title: String(title || ''), subtitle: String(subtitle || ''), pillar, timer };
    if (!expanded) {
      renderStructure(true);
    }
  },

  notifyThemeChange() {
    pushToNativeAndSubscribers();
  },

  getSnapshot() {
    return buildSnapshot();
  },

  isExpanded() {
    return expanded;
  },

  subscribe(fn) {
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  },
};
