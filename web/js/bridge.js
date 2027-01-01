/**
 * Stead v2.0.0 — Bidirectional Android 16 + Vivo OriginOS 6 JS Bridge
 * (`window.SteadAndroidBridge` <-> `window.SteadNative`).
 * Safely degrades to no-ops inside desktop/mobile web browsers.
 */

const actionListeners = new Set();
const stepListeners = new Set();
const insetListeners = new Set();
const permissionListeners = new Set();
const usageListeners = new Set();
const brainrotListeners = new Set();
const islandStateListeners = new Set();
const backHandlers = new Set();

let lastInsets = { topPx: 0, bottomPx: 0 };
let cachedAndroidInfo = null;
let cachedUsageStats = null;

function getNativeBridge() {
  if (typeof window !== 'undefined' && window.SteadAndroidBridge) {
    return window.SteadAndroidBridge;
  }
  return null;
}

function defaultWebInfo() {
  return {
    isAndroid: false,
    apiLevel: 0,
    androidVersion: '',
    deviceManufacturer: '',
    deviceModel: '',
    isVivo: false,
    originOsVersion: '',
    islandMode: 'auto',
    resolvedIslandMode: 'liveupdate',
    appVersion: 'web-2.1.0',
    versionCode: 0,
    overlayGranted: false,
    notificationsGranted: false,
    promotedNotificationsSupported: false,
    promotedNotificationsGranted: false,
    usageStatsGranted: false,
    activityRecognitionGranted: false,
    batteryOptimizationIgnored: false,
    exactAlarmGranted: false,
    stepsSupported: false,
    overlayEnabled: false,
    cutoutCenterX: 0,
    cutoutTopPx: 0,
    cutoutBottomPx: 0,
    cutoutWidthPx: 0,
    cutoutHeightPx: 0,
    hasDisplayCutout: false,
    hasPromotableCharacteristics: false,
    serviceRunning: false,
    sqliteReady: false,
  };
}

function defaultUsageStats() {
  return {
    granted: false,
    updatedAt: null,
    todayScreenMins: 0,
    yesterdayScreenMins: 0,
    todayBrainrotMins: 0,
    yesterdayBrainrotMins: 0,
    pickupsToday: 0,
    topApps: [],
  };
}

function parseJsonSafe(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return null;
  }
}

function normalizeAndroidInfo(raw) {
  const parsed = parseJsonSafe(raw);
  if (!parsed) return { ...defaultWebInfo(), isAndroid: isAndroid() };
  const mfg = String(parsed.deviceManufacturer || '');
  const isVivo = Boolean(parsed.isVivo ?? /vivo|iqoo/i.test(mfg));
  return {
    isAndroid: true,
    apiLevel: Number(parsed.apiLevel) || 0,
    androidVersion: String(parsed.androidVersion || ''),
    deviceManufacturer: mfg,
    deviceModel: String(parsed.deviceModel || ''),
    isVivo,
    originOsVersion: String(parsed.originOsVersion || ''),
    islandMode: String(parsed.islandMode || 'auto'),
    resolvedIslandMode: String(parsed.resolvedIslandMode || (isVivo ? 'origin' : 'liveupdate')),
    appVersion: String(parsed.appVersion || '2.1.0'),
    versionCode: Number(parsed.versionCode) || 0,
    overlayGranted: Boolean(parsed.overlayGranted),
    notificationsGranted: Boolean(parsed.notificationsGranted),
    promotedNotificationsSupported: Boolean(parsed.promotedNotificationsSupported),
    promotedNotificationsGranted: Boolean(parsed.promotedNotificationsGranted),
    usageStatsGranted: Boolean(parsed.usageStatsGranted),
    activityRecognitionGranted: Boolean(parsed.activityRecognitionGranted),
    batteryOptimizationIgnored: Boolean(parsed.batteryOptimizationIgnored),
    exactAlarmGranted: Boolean(parsed.exactAlarmGranted),
    stepsSupported: Boolean(parsed.stepsSupported),
    overlayEnabled: Boolean(parsed.overlayEnabled),
    cutoutCenterX: Number(parsed.cutoutCenterX) || 0,
    cutoutTopPx: Number(parsed.cutoutTopPx) || 0,
    cutoutBottomPx: Number(parsed.cutoutBottomPx) || 0,
    cutoutWidthPx: Number(parsed.cutoutWidthPx) || 0,
    cutoutHeightPx: Number(parsed.cutoutHeightPx) || 0,
    hasDisplayCutout: Boolean(parsed.hasDisplayCutout),
    hasPromotableCharacteristics: Boolean(parsed.hasPromotableCharacteristics),
    serviceRunning: Boolean(parsed.serviceRunning),
    sqliteReady: Boolean(parsed.sqliteReady),
  };
}

function normalizeUsageStats(raw) {
  const parsed = parseJsonSafe(raw);
  if (!parsed) return defaultUsageStats();
  return {
    granted: Boolean(parsed.granted),
    updatedAt: parsed.updatedAt || Date.now(),
    todayScreenMins: Math.max(0, Math.round(Number(parsed.todayScreenMins) || 0)),
    yesterdayScreenMins: Math.max(0, Math.round(Number(parsed.yesterdayScreenMins) || 0)),
    todayBrainrotMins: Math.max(0, Math.round(Number(parsed.todayBrainrotMins) || 0)),
    yesterdayBrainrotMins: Math.max(0, Math.round(Number(parsed.yesterdayBrainrotMins) || 0)),
    pickupsToday: Math.max(0, Math.round(Number(parsed.pickupsToday) || 0)),
    topApps: Array.isArray(parsed.topApps)
      ? parsed.topApps.slice(0, 20).map((a) => ({
          packageName: String(a?.packageName || '').slice(0, 120),
          label: String(a?.label || 'App').slice(0, 64),
          mins: Math.max(0, Math.round(Number(a?.mins) || 0)),
          isBrainrot: Boolean(a?.isBrainrot),
        }))
      : [],
  };
}

export function isAndroid() {
  return Boolean(getNativeBridge());
}

function callVoid(methodName, ...args) {
  const native = getNativeBridge();
  if (!native || typeof native[methodName] !== 'function') return false;
  try {
    native[methodName](...args);
    return true;
  } catch (err) {
    console.warn(`[Stead bridge] ${methodName} failed:`, err);
    return false;
  }
}

/**
 * Install inbound callbacks on `window.SteadNative` so Android pushes Live Update
 * actions, steps, cutouts, permissions, real UsageStats, brainrot nudges & widget launches.
 */
function installInboundCallbacks() {
  if (typeof window === 'undefined') return;

  window.SteadNative = {
    onAction(type, action) {
      const safeType = String(type || 'system');
      const safeAction = String(action || '');
      actionListeners.forEach((fn) => {
        try { fn(safeType, safeAction); } catch (err) { console.error('[Stead bridge] onAction:', err); }
      });
    },

    onStepUpdate(steps, distanceKm) {
      const safeSteps = Math.max(0, Math.round(Number(steps) || 0));
      const safeKm = Math.max(0, Number(distanceKm) || 0);
      stepListeners.forEach((fn) => {
        try { fn(safeSteps, safeKm); } catch (err) { console.error('[Stead bridge] onStepUpdate:', err); }
      });
    },

    onInsets(topPx, bottomPx) {
      const top = Math.max(0, Math.min(220, Math.round(Number(topPx) || 0)));
      const bottom = Math.max(0, Math.min(220, Math.round(Number(bottomPx) || 0)));
      lastInsets = { topPx: top, bottomPx: bottom };
      document.documentElement.style.setProperty('--android-inset-top', `${top}px`);
      document.documentElement.style.setProperty('--android-inset-bottom', `${bottom}px`);
      document.documentElement.dataset.androidInsets = top > 0 || bottom > 0 ? 'true' : 'false';
      insetListeners.forEach((fn) => {
        try { fn(lastInsets); } catch (err) { console.error('[Stead bridge] onInsets:', err); }
      });
    },

    onPermissionState(json) {
      const info = normalizeAndroidInfo(json);
      cachedAndroidInfo = info;
      permissionListeners.forEach((fn) => {
        try { fn(info); } catch (err) { console.error('[Stead bridge] onPermissionState:', err); }
      });
    },

    onUsageStats(json) {
      const snap = normalizeUsageStats(json);
      cachedUsageStats = snap;
      usageListeners.forEach((fn) => {
        try { fn(snap); } catch (err) { console.error('[Stead bridge] onUsageStats:', err); }
      });
    },

    onBrainrotNudge(packageName, label) {
      const pkg = String(packageName || '');
      const safeLabel = String(label || 'a distracting app');
      brainrotListeners.forEach((fn) => {
        try { fn(pkg, safeLabel); } catch (err) { console.error('[Stead bridge] onBrainrotNudge:', err); }
      });
    },

    onIslandStateChange(json) {
      const parsed = parseJsonSafe(json);
      if (!parsed) return;
      islandStateListeners.forEach((fn) => {
        try { fn(parsed); } catch (err) { console.error('[Stead bridge] onIslandStateChange:', err); }
      });
    },

    handleBack() {
      for (const fn of backHandlers) {
        try {
          if (fn() === true) return true;
        } catch {
          // continue checking remaining handlers
        }
      }
      return false;
    },
  };
}

installInboundCallbacks();

export const bridge = {
  isAndroid,

  syncIsland(payload) {
    const json = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return callVoid('syncIsland', json);
  },

  setOverlayEnabled(enabled) {
    return callVoid('setOverlayEnabled', Boolean(enabled));
  },

  setIslandConfig(config) {
    const json = typeof config === 'string' ? config : JSON.stringify(config);
    return callVoid('setIslandConfig', json);
  },

  showAlignmentGuide(durationMs = 5000) {
    return callVoid('showAlignmentGuide', Math.max(1000, Math.min(15000, Math.round(Number(durationMs) || 5000))));
  },

  testLiveUpdate() {
    const native = getNativeBridge();
    if (!native || typeof native.testLiveUpdate !== 'function') {
      return { ok: false, promoted: false, hasPromotableCharacteristics: false, message: 'Live Updates run inside the Android 16 app.' };
    }
    try {
      const parsed = parseJsonSafe(native.testLiveUpdate());
      return parsed || { ok: false, promoted: false, hasPromotableCharacteristics: false, message: 'No response from Live Update service.' };
    } catch (err) {
      return { ok: false, promoted: false, hasPromotableCharacteristics: false, message: String(err?.message || 'Test failed.') };
    }
  },

  testOriginIsland() {
    const native = getNativeBridge();
    if (!native || typeof native.testOriginIsland !== 'function') {
      return { ok: false, isVivo: false, sceneRegistered: false, message: 'Origin Island sync runs inside the Vivo Android 16 app.' };
    }
    try {
      const parsed = parseJsonSafe(native.testOriginIsland());
      return parsed || { ok: false, isVivo: false, sceneRegistered: false, message: 'No response from Origin Island sender.' };
    } catch (err) {
      return { ok: false, isVivo: false, sceneRegistered: false, message: String(err?.message || 'Origin Island test failed.') };
    }
  },

  syncAlarms(alarmsCfg) {
    const json = typeof alarmsCfg === 'string' ? alarmsCfg : JSON.stringify(alarmsCfg);
    return callVoid('syncAlarms', json);
  },

  refreshWidget() {
    return callVoid('refreshWidget');
  },

  setTheme(theme) {
    return callVoid('setTheme', theme === 'evening' ? 'evening' : 'day');
  },

  triggerHaptic(type = 'light') {
    if (callVoid('triggerHaptic', String(type))) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const patterns = { light: 10, medium: 18, success: [12, 40, 18], warning: [22, 40, 22], breathe: 8 };
      try { navigator.vibrate(patterns[type] ?? 10); } catch { /* ignore */ }
    }
    return false;
  },

  // SQLite local persistence (stead_local.db)
  dbSaveState(json) {
    const native = getNativeBridge();
    if (!native || typeof native.dbSaveState !== 'function') return false;
    try {
      const str = typeof json === 'string' ? json : JSON.stringify(json);
      return Boolean(native.dbSaveState(str));
    } catch {
      return false;
    }
  },

  dbLoadState() {
    const native = getNativeBridge();
    if (!native || typeof native.dbLoadState !== 'function') return '';
    try {
      return String(native.dbLoadState() || '');
    } catch {
      return '';
    }
  },

  // Real Android UsageStatsManager
  getUsageStats() {
    const native = getNativeBridge();
    if (!native || typeof native.getUsageStats !== 'function') {
      return cachedUsageStats || defaultUsageStats();
    }
    try {
      const snap = normalizeUsageStats(native.getUsageStats());
      cachedUsageStats = snap;
      return snap;
    } catch {
      return cachedUsageStats || defaultUsageStats();
    }
  },

  getCachedUsageStats() {
    return cachedUsageStats || defaultUsageStats();
  },

  // All 8 permission & OS settings intents
  openOverlaySettings() { return callVoid('openOverlaySettings'); },
  openUsageSettings() { return callVoid('openUsageSettings'); },
  openOriginIslandSettings() { return callVoid('openOriginIslandSettings'); },
  openLiveUpdateSettings() { return callVoid('openLiveUpdateSettings'); },
  openBatteryOptimizationSettings() { return callVoid('openBatteryOptimizationSettings'); },
  openAutostartSettings() { return callVoid('openAutostartSettings'); },
  openExactAlarmSettings() { return callVoid('openExactAlarmSettings'); },
  openAppInfoSettings() { return callVoid('openAppInfoSettings'); },
  requestAndroidPermissions() { return callVoid('requestAndroidPermissions'); },

  getAndroidInfo() {
    const native = getNativeBridge();
    if (!native || typeof native.getAndroidInfo !== 'function') {
      return cachedAndroidInfo || defaultWebInfo();
    }
    try {
      const info = normalizeAndroidInfo(native.getAndroidInfo());
      cachedAndroidInfo = info;
      return info;
    } catch {
      return cachedAndroidInfo || { ...defaultWebInfo(), isAndroid: true };
    }
  },

  /**
   * Computes an 8-point Permission Health summary for the UI.
   */
  getPermissionHealth(infoInput) {
    const info = infoInput || this.getAndroidInfo();
    const items = [
      { key: 'overlay', label: 'Display over other apps', detail: 'Optional custom camera cutout overlay (not needed for native Origin Island)', granted: Boolean(info.overlayGranted), critical: !info.isVivo, action: 'openOverlaySettings' },
      { key: 'notifications', label: 'Notifications', detail: 'Required for Origin Island sync, Live Updates, timers, and reminders', granted: Boolean(info.notificationsGranted), critical: true, action: 'requestAndroidPermissions' },
      { key: 'promoted', label: info.isVivo ? 'Origin Island / Live Updates' : 'Android 16 Live Updates', detail: info.isVivo ? 'Allows Stead to sync directly with Vivo Origin Island & status-bar capsule' : 'Promotes ongoing focus & run timers to status bar & lock screen', granted: Boolean(info.promotedNotificationsGranted), critical: true, action: info.isVivo ? 'openOriginIslandSettings' : 'openLiveUpdateSettings' },
      { key: 'usage', label: 'Usage Access (Screen Time)', detail: 'Reads real phone minutes & powers opt-in Brainrot nudges', granted: Boolean(info.usageStatsGranted), critical: false, action: 'openUsageSettings' },
      { key: 'activity', label: 'Physical Activity (Steps)', detail: 'Feeds real hardware step counts into Run sessions', granted: Boolean(info.activityRecognitionGranted), critical: false, action: 'requestAndroidPermissions' },
      { key: 'battery', label: 'Unrestricted Battery', detail: 'Prevents Android from putting the live Island timer to sleep', granted: Boolean(info.batteryOptimizationIgnored), critical: true, action: 'openBatteryOptimizationSettings' },
      { key: 'alarm', label: 'Exact Alarms', detail: 'Fires Work Hard-Stop, Bedtime & Morning reminders on time', granted: Boolean(info.exactAlarmGranted), critical: false, action: 'openExactAlarmSettings' },
      { key: 'autostart', label: info.isVivo ? 'Vivo Autostart & Background' : 'Background App Info', detail: info.isVivo ? 'Allow Autostart & lock Stead in Recents on OriginOS 6' : 'Verify unrestricted background running in App Info', granted: Boolean(info.serviceRunning && info.batteryOptimizationIgnored), critical: false, action: 'openAutostartSettings' },
    ];
    const score = items.filter((i) => i.granted).length;
    const criticalMissing = items.filter((i) => i.critical && !i.granted).length;
    return { score, total: items.length, criticalMissing, items };
  },

  getInsets() {
    return { ...lastInsets };
  },

  onAction(fn) { actionListeners.add(fn); return () => actionListeners.delete(fn); },
  onStepUpdate(fn) { stepListeners.add(fn); return () => stepListeners.delete(fn); },
  onInsets(fn) { insetListeners.add(fn); return () => insetListeners.delete(fn); },
  onPermissionState(fn) { permissionListeners.add(fn); return () => permissionListeners.delete(fn); },
  onUsageStats(fn) { usageListeners.add(fn); return () => usageListeners.delete(fn); },
  onBrainrotNudge(fn) { brainrotListeners.add(fn); return () => brainrotListeners.delete(fn); },
  onIslandStateChange(fn) { islandStateListeners.add(fn); return () => islandStateListeners.delete(fn); },
  registerBackHandler(fn) { backHandlers.add(fn); return () => backHandlers.delete(fn); },
};
