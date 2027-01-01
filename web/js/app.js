/**
 * Stead — Application Shell, SPA Router, Theme Engine, Work Cutoff Watcher & Modal Manager.
 * Pure ES Modules · Zero external dependencies · Offline-first.
 */

import { store } from './store.js';
import { bridge } from './bridge.js';
import { audio } from './audio.js';
import { charts } from './charts.js';
import { island } from './island.js';

const VIEW_IDS = ['today', 'focus', 'body', 'detox', 'knowledge', 'rhythm'];

const VIEW_LOADERS = {
  today: () => import('./views/today.js'),
  focus: () => import('./views/focus.js'),
  body: () => import('./views/body.js'),
  detox: () => import('./views/detox.js'),
  knowledge: () => import('./views/knowledge.js'),
  rhythm: () => import('./views/rhythm.js'),
};

let currentViewId = 'today';
let currentCleanup = null;
let viewRootEl = null;
let modalEl = null;
let modalTitleEl = null;
let modalBodyEl = null;
let modalCloseCallback = null;
let toastRegionEl = null;
let lastCutoffAlertKey = '';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveTheme(mode) {
  if (mode === 'day' || mode === 'evening') return mode;
  const hour = new Date().getHours();
  return hour >= 19 || hour < 6 ? 'evening' : 'day';
}

function updateThemeIconsAndButtons(mode, effective) {
  document.documentElement.dataset.theme = effective;
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', effective === 'evening' ? '#141918' : '#F6F4EF');

  document.querySelectorAll('[data-theme-set]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.themeSet === mode ? 'true' : 'false');
  });

  const phaseDot = document.getElementById('sidebar-phase-dot');
  const phaseName = document.getElementById('sidebar-phase-name');
  const phaseCutoff = document.getElementById('sidebar-phase-cutoff');
  const cutoff = store.getWorkCutoffInfo();

  if (phaseDot) phaseDot.dataset.pillar = effective === 'evening' ? 'sleep' : cutoff.phaseKey === 'live' ? 'warm' : 'mind';
  if (phaseName) phaseName.textContent = effective === 'evening' ? 'Evening Rest' : 'Day Clarity';
  if (phaseCutoff) {
    const stopStr = `${String(cutoff.workStopHour).padStart(2, '0')}:00`;
    phaseCutoff.textContent = cutoff.status === 'after' ? 'Off the clock' : `Cutoff ${stopStr}`;
  }

  const cycleIcon = document.getElementById('theme-cycle-icon');
  if (cycleIcon) {
    cycleIcon.innerHTML = effective === 'evening'
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'
      : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
  }

  bridge.setTheme(effective);
}

function applyTheme(mode, persist = false) {
  const validMode = ['auto', 'day', 'evening'].includes(mode) ? mode : 'auto';
  if (persist) store.updateProfile({ theme: validMode });
  const effective = resolveTheme(validMode);
  updateThemeIconsAndButtons(validMode, effective);
  island.notifyThemeChange();
  return effective;
}

function showAccessibleToast(title, subtitle = '', colorKey = 'mind') {
  const pillar = ['mind', 'move', 'know', 'sleep', 'warm', 'detox'].includes(colorKey) ? colorKey : 'mind';
  island.pulseToast(title, subtitle, pillar);

  if (!toastRegionEl) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="dot" data-pillar="${pillar}"></span><span>${escapeHtml(title)}${subtitle ? ` — ${escapeHtml(subtitle)}` : ''}</span>`;
  if (island.isExpanded()) {
    toastRegionEl.appendChild(el);
  } else {
    // Keep live announcement accessible without double floating visuals
    el.className = 'sr-only';
    toastRegionEl.appendChild(el);
  }
  window.setTimeout(() => el.remove(), 3500);
}

function setupModal() {
  modalEl = document.getElementById('stead-modal');
  modalTitleEl = document.getElementById('stead-modal-title');
  modalBodyEl = document.getElementById('stead-modal-body');
  if (!modalEl) return;

  modalEl.querySelectorAll('[data-modal-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal());
  });

  // Fallback light-dismiss for browsers without native closedby="any"
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    modalEl.addEventListener('click', (event) => {
      if (event.target !== modalEl) return;
      const rect = modalEl.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) closeModal();
    });
  }

  modalEl.addEventListener('close', () => {
    modalEl.removeAttribute('data-closing');
    if (typeof modalCloseCallback === 'function') {
      const cb = modalCloseCallback;
      modalCloseCallback = null;
      cb();
    }
  });

  bridge.registerBackHandler(() => {
    if (modalEl && modalEl.open) {
      closeModal();
      return true;
    }
    return false;
  });
}

function closeModal() {
  if (!modalEl || !modalEl.open) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    modalEl.close();
    return;
  }
  modalEl.dataset.closing = 'true';
  window.setTimeout(() => {
    if (modalEl.open) modalEl.close();
  }, 160);
}

function openModal({ title = 'Stead', content = '', ariaLabel = '', onClose = null, compact = false } = {}) {
  if (!modalEl) setupModal();
  if (!modalEl) return null;

  modalEl.dataset.compact = compact ? 'true' : 'false';
  if (modalTitleEl) modalTitleEl.textContent = title;
  if (ariaLabel) modalEl.setAttribute('aria-label', ariaLabel);
  else modalEl.removeAttribute('aria-label');

  modalBodyEl.innerHTML = '';
  if (content instanceof Node) {
    modalBodyEl.appendChild(content);
  } else {
    modalBodyEl.innerHTML = String(content || '');
  }

  modalCloseCallback = onClose;
  if (!modalEl.open) {
    modalEl.showModal();
  }
  return {
    dialog: modalEl,
    body: modalBodyEl,
    close: closeModal,
  };
}

function updateNavActive(viewId) {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    const isMatch = el.dataset.nav === viewId;
    if (el.classList.contains('nav-item')) {
      if (isMatch) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    }
  });
}

const ctx = {
  store,
  island,
  bridge,
  audio,
  charts,
  navigate,
  toast: showAccessibleToast,
  openModal,
  closeModal,
  escapeHtml,
  setTheme: (mode) => applyTheme(mode, true),
  getTheme: () => (document.documentElement.dataset.theme === 'evening' ? 'evening' : 'day'),
  get currentView() {
    return currentViewId;
  },
};

function renderMissingView(container, viewId) {
  container.innerHTML = `<div class="view-stack view-enter">
    <div class="view-header">
      <div class="view-header-copy">
        <span class="eyebrow">Stead</span>
        <h1 tabindex="-1">${escapeHtml(viewId)}</h1>
        <p class="lede">This space is getting ready. Try another tab for now.</p>
      </div>
    </div>
  </div>`;
}

async function mountView(viewId, updateHash = true, { isInitial = false } = {}) {
  const safeId = VIEW_IDS.includes(viewId) ? viewId : 'today';
  currentViewId = safeId;
  updateNavActive(safeId);

  if (updateHash && window.location.hash !== `#${safeId}`) {
    window.history.pushState({ viewId: safeId }, '', `#${safeId}`);
  }

  let mod = null;
  try {
    mod = await VIEW_LOADERS[safeId]();
  } catch (err) {
    console.warn(`[Stead] Failed loading view "${safeId}":`, err);
  }

  const doRender = () => {
    if (typeof currentCleanup === 'function') {
      try {
        currentCleanup();
      } catch (err) {
        console.warn('[Stead] cleanup error:', err);
      }
      currentCleanup = null;
    }
    if (!viewRootEl) return;
    viewRootEl.innerHTML = '';
    if (mod && typeof mod.render === 'function') {
      const cleanup = mod.render(viewRootEl, ctx);
      if (typeof cleanup === 'function') currentCleanup = cleanup;
    } else {
      renderMissingView(viewRootEl, safeId);
    }
  };

  const focusHeading = () => {
    if (isInitial) return;
    const h1 = viewRootEl?.querySelector('h1');
    if (h1) {
      if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
      h1.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (!isInitial && typeof document.startViewTransition === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const transition = document.startViewTransition(() => {
      doRender();
    });
    transition.finished.finally(focusHeading);
  } else {
    doRender();
    focusHeading();
  }
}

export function navigate(viewId, { updateHash = true } = {}) {
  const target = VIEW_IDS.includes(viewId) ? viewId : 'today';
  if (island.isExpanded()) island.collapse();
  mountView(target, updateHash);
}

function bindGlobalControls() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.nav);
    });
  });

  document.querySelectorAll('[data-theme-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.themeSet, true);
      bridge.triggerHaptic('light');
    });
  });

  document.querySelector('[data-theme-cycle]')?.addEventListener('click', () => {
    const cur = store.getState().profile.theme;
    const next = cur === 'auto' ? 'day' : cur === 'day' ? 'evening' : 'auto';
    applyTheme(next, true);
    showAccessibleToast(`Theme: ${next === 'auto' ? 'Auto circadian' : next === 'day' ? 'Day Clarity' : 'Evening Rest'}`, '', next === 'evening' ? 'sleep' : 'warm');
  });

  // Keyboard shortcuts: Escape closes island/modal; Alt+1..6 switches views cleanly
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && island.isExpanded() && !modalEl?.open) {
      e.preventDefault();
      island.collapse();
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < VIEW_IDS.length) {
        e.preventDefault();
        navigate(VIEW_IDS[idx]);
      }
    }
  });

  window.addEventListener('hashchange', () => {
    const id = window.location.hash.replace(/^#/, '');
    if (VIEW_IDS.includes(id) && id !== currentViewId) {
      mountView(id, false);
    }
  });

  // Back stack on Android: return to Today before exiting app
  bridge.registerBackHandler(() => {
    if (currentViewId !== 'today') {
      navigate('today');
      return true;
    }
    return false;
  });
}

function startWorkCutoffWatcher() {
  const check = () => {
    const profile = store.getState().profile;
    updateThemeIconsAndButtons(profile.theme, resolveTheme(profile.theme));

    const cutoff = store.getWorkCutoffInfo();
    const todayKey = store.getTodayKey();
    if (cutoff.status === 'after') {
      const alertKey = `${todayKey}_cutoff`;
      if (lastCutoffAlertKey !== alertKey) {
        lastCutoffAlertKey = alertKey;
        const now = new Date();
        // Gently announce right around cutoff hour (not on late-night first load)
        if (now.getHours() === Number(profile.workStopHour) && now.getMinutes() <= 15) {
          audio.playChime('cutoff');
          bridge.triggerHaptic('success');
          showAccessibleToast('Work day complete', 'Close your tabs — go live.', 'warm');
        }
      }
    }
  };

  window.setInterval(check, 60000);
}

function syncNativeStateOnResume() {
  if (!bridge.isAndroid()) return;
  try {
    const info = bridge.getAndroidInfo();
    if (info.isAndroid && info.usageStatsGranted) {
      const usage = bridge.getUsageStats();
      if (usage && usage.granted) {
        store.setAndroidUsage(usage);
      }
    }
    bridge.setIslandConfig(island.getConfig());
    bridge.syncAlarms(store.getAlarmPayload());
    bridge.refreshWidget();
  } catch (err) {
    console.warn('[Stead] native resume sync warning:', err);
  }
}

function init() {
  viewRootEl = document.getElementById('view-root');
  toastRegionEl = document.getElementById('toast-region');
  setupModal();

  // Hydrate newer state from SQLite on Android before binding theme/views
  if (bridge.isAndroid()) {
    store.hydrateFromNative();
  }

  // Sync audio preferences from store
  const profile = store.getState().profile;
  audio.setEnabled(profile.soundEnabled !== false);
  audio.setVolume(profile.soundVolume ?? 0.45);
  applyTheme(profile.theme, false);

  // Keep audio/theme/alarms/widget synced with store updates
  store.subscribe((state, reason) => {
    if (reason === 'profile' || reason === 'reset' || reason === 'import' || reason === 'alarms') {
      audio.setEnabled(state.profile.soundEnabled !== false);
      audio.setVolume(state.profile.soundVolume ?? 0.45);
      updateThemeIconsAndButtons(state.profile.theme, resolveTheme(state.profile.theme));
      bridge.syncAlarms(store.getAlarmPayload());
    }
    if (reason === 'session' || reason === 'day' || reason === 'today' || reason === 'reset' || reason === 'import' || reason === 'usage') {
      bridge.refreshWidget();
    }
  });

  // Inbound real Android UsageStats updates
  bridge.onUsageStats((snap) => {
    if (snap && snap.granted) {
      store.setAndroidUsage(snap);
    }
  });

  // Inbound Brainrot Nudge notification while Detox / Phone-Away Study is active
  bridge.onBrainrotNudge((_pkg, label) => {
    island.pulseToast(`Paused for ${label}`, 'Take a breath — return to Stead when ready.', 'detox');
    audio.playChime('soft');
  });

  // Mount persistent OriginOS 6 Atomic Island
  island.mount(
    document.getElementById('island-stage'),
    document.getElementById('island-scrim'),
  );

  // Push config, alarms & pull initial Android UsageStats
  syncNativeStateOnResume();

  // Refresh permissions & real UsageStats whenever user returns to app
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncNativeStateOnResume();
    }
  });

  // Remove temporary pending preview flag if set in head script
  delete document.documentElement.dataset.previewPending;

  bindGlobalControls();
  startWorkCutoffWatcher();

  // Initial route (skip programmatic h1 focus box on first paint)
  const initialHash = window.location.hash.replace(/^#/, '');
  const initialView = VIEW_IDS.includes(initialHash) ? initialHash : 'today';
  mountView(initialView, !initialHash, { isInitial: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
