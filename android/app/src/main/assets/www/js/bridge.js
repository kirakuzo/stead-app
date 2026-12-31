/**
 * Stead — Bidirectional Android 16 JS Bridge (`window.SteadAndroidBridge` <-> `window.SteadNative`).
 * Safely degrades to no-ops inside desktop/mobile web browsers.
 */

const actionListeners = new Set();
const stepListeners = new Set();
const insetListeners = new Set();
const permissionListeners = new Set();
const backHandlers = new Set();

let lastInsets = { topPx: 0, bottomPx: 0 };
let cachedAndroidInfo = null;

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
    appVersion: 'web-1.0.0',
    overlayGranted: false,
    notificationsGranted: false,
    promotedNotificationsSupported: false,
    usageStatsGranted: false,
    activityRecognitionGranted: false,
    stepsSupported: false,
    overlayEnabled: false,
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
  return {
    isAndroid: true,
    apiLevel: Number(parsed.apiLevel) || 0,
    androidVersion: String(parsed.androidVersion || ''),
    deviceManufacturer: String(parsed.deviceManufacturer || ''),
    deviceModel: String(parsed.deviceModel || ''),
    appVersion: String(parsed.appVersion || '1.0.0'),
    overlayGranted: Boolean(parsed.overlayGranted),
    notificationsGranted: Boolean(parsed.notificationsGranted),
    promotedNotificationsSupported: Boolean(parsed.promotedNotificationsSupported),
    usageStatsGranted: Boolean(parsed.usageStatsGranted),
    activityRecognitionGranted: Boolean(parsed.activityRecognitionGranted),
    stepsSupported: Boolean(parsed.stepsSupported),
    overlayEnabled: Boolean(parsed.overlayEnabled),
  };
}

export function isAndroid() {
  return Boolean(getNativeBridge());
}

/**
 * Install inbound callbacks on `window.SteadNative` so Kotlin WebView can push
 * Live Update notification actions, hardware step updates, cutout insets, and permissions.
 */
function installInboundCallbacks() {
  if (typeof window === 'undefined') return;

  window.SteadNative = {
    onAction(type, action) {
      const safeType = String(type || 'system');
      const safeAction = String(action || '');
      actionListeners.forEach((fn) => {
        try {
          fn(safeType, safeAction);
        } catch (err) {
          console.error('[Stead bridge] onAction listener error:', err);
        }
      });
    },

    onStepUpdate(steps, distanceKm) {
      const safeSteps = Math.max(0, Math.round(Number(steps) || 0));
      const safeKm = Math.max(0, Number(distanceKm) || 0);
      stepListeners.forEach((fn) => {
        try {
          fn(safeSteps, safeKm);
        } catch (err) {
          console.error('[Stead bridge] onStepUpdate listener error:', err);
        }
      });
    },

    onInsets(topPx, bottomPx) {
      const top = Math.max(0, Math.min(200, Math.round(Number(topPx) || 0)));
      const bottom = Math.max(0, Math.min(200, Math.round(Number(bottomPx) || 0)));
      lastInsets = { topPx: top, bottomPx: bottom };
      document.documentElement.style.setProperty('--android-inset-top', `${top}px`);
      document.documentElement.style.setProperty('--android-inset-bottom', `${bottom}px`);
      document.documentElement.dataset.androidInsets = top > 0 || bottom > 0 ? 'true' : 'false';
      insetListeners.forEach((fn) => {
        try {
          fn(lastInsets);
        } catch (err) {
          console.error('[Stead bridge] onInsets listener error:', err);
        }
      });
    },

    onPermissionState(json) {
      const info = normalizeAndroidInfo(json);
      cachedAndroidInfo = info;
      permissionListeners.forEach((fn) => {
        try {
          fn(info);
        } catch (err) {
          console.error('[Stead bridge] onPermissionState listener error:', err);
        }
      });
    },

    /**
     * Optional query called by Android back dispatcher: returns true if the web app
     * closed an expanded island/modal or moved back internally.
     */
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

  /**
   * Sends the live Atomic Island snapshot JSON string to Android 16 Live Updates
   * and the OriginOS 6-style floating overlay service.
   */
  syncIsland(payload) {
    const native = getNativeBridge();
    if (!native || typeof native.syncIsland !== 'function') return false;
    try {
      const json = typeof payload === 'string' ? payload : JSON.stringify(payload);
      native.syncIsland(json);
      return true;
    } catch (err) {
      console.warn('[Stead bridge] syncIsland failed:', err);
      return false;
    }
  },

  setOverlayEnabled(enabled) {
    const native = getNativeBridge();
    if (!native || typeof native.setOverlayEnabled !== 'function') return false;
    try {
      native.setOverlayEnabled(Boolean(enabled));
      return true;
    } catch (err) {
      console.warn('[Stead bridge] setOverlayEnabled failed:', err);
      return false;
    }
  },

  setTheme(theme) {
    const resolved = theme === 'evening' ? 'evening' : 'day';
    const native = getNativeBridge();
    if (!native || typeof native.setTheme !== 'function') return false;
    try {
      native.setTheme(resolved);
      return true;
    } catch (err) {
      console.warn('[Stead bridge] setTheme failed:', err);
      return false;
    }
  },

  /**
   * Haptic cue: 'light' | 'medium' | 'success' | 'warning' | 'breathe'
   */
  triggerHaptic(type = 'light') {
    const native = getNativeBridge();
    if (native && typeof native.triggerHaptic === 'function') {
      try {
        native.triggerHaptic(String(type));
        return true;
      } catch {
        // fall through gracefully
      }
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const patterns = { light: 10, medium: 18, success: [12, 40, 18], warning: [22, 40, 22], breathe: 8 };
      try {
        navigator.vibrate(patterns[type] ?? 10);
      } catch {
        // vibration blocked before user gesture
      }
    }
    return false;
  },

  openUsageSettings() {
    const native = getNativeBridge();
    if (!native || typeof native.openUsageSettings !== 'function') return false;
    try {
      native.openUsageSettings();
      return true;
    } catch (err) {
      console.warn('[Stead bridge] openUsageSettings failed:', err);
      return false;
    }
  },

  requestAndroidPermissions() {
    const native = getNativeBridge();
    if (!native || typeof native.requestAndroidPermissions !== 'function') return false;
    try {
      native.requestAndroidPermissions();
      return true;
    } catch (err) {
      console.warn('[Stead bridge] requestAndroidPermissions failed:', err);
      return false;
    }
  },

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

  getInsets() {
    return { ...lastInsets };
  },

  onAction(fn) {
    actionListeners.add(fn);
    return () => actionListeners.delete(fn);
  },

  onStepUpdate(fn) {
    stepListeners.add(fn);
    return () => stepListeners.delete(fn);
  },

  onInsets(fn) {
    insetListeners.add(fn);
    return () => insetListeners.delete(fn);
  },

  onPermissionState(fn) {
    permissionListeners.add(fn);
    return () => permissionListeners.delete(fn);
  },

  registerBackHandler(fn) {
    backHandlers.add(fn);
    return () => backHandlers.delete(fn);
  },
};
