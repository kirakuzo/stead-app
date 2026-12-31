package app.stead.living;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.view.DisplayCutout;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.List;

/**
 * Main Activity hosting the offline Stead web app inside a hardened HTTPS-origin WebView
 * with edge-to-edge display cutouts, adaptive Day/Evening system bars, Android 13–16
 * predictive back handling, runtime permissions, and live bidirectional bridging to
 * AtomicIslandService.
 */
public final class MainActivity extends Activity {

    private static final int REQ_RUNTIME_PERMS = 2001;
    private static final int REQ_OVERLAY_SETTINGS = 2002;

    private static WeakReference<MainActivity> activeInstance = new WeakReference<>(null);

    private WebView webView;
    private LocalAssetHandler assetHandler;
    private boolean pageReady = false;
    private boolean pendingOverlayEnableAfterSettings = false;
    private int lastTopCssPx = 0;
    private int lastBottomCssPx = 0;
    private String lastPayloadJson = "";
    private String pendingActionType = null;
    private String pendingAction = null;
    private OnBackInvokedCallback backCallback;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Transition cleanly off splash theme into runtime palette theme
        setTheme(R.style.Theme_Stead);
        activeInstance = new WeakReference<>(this);

        configureEdgeToEdge();
        assetHandler = new LocalAssetHandler(this);

        webView = new WebView(this);
        webView.setBackgroundColor(getColor(R.color.stead_bg));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setTextZoom(100);

        webView.addJavascriptInterface(new SteadJsBridge(this), "SteadAndroidBridge");
        webView.setWebViewClient(new SteadWebViewClient());

        webView.setOnApplyWindowInsetsListener((view, windowInsets) -> {
            pushInsetsFrom(windowInsets);
            return windowInsets;
        });

        setContentView(webView);
        registerBackDispatcher();

        if (savedInstanceState == null) {
            webView.loadUrl(LocalAssetHandler.START_URL);
        } else {
            webView.restoreState(savedInstanceState);
        }
        handleIncomingIntent(getIntent());
    }

    private void configureEdgeToEdge() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
        } else {
            @SuppressWarnings("deprecation")
            int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
            window.getDecorView().setSystemUiVisibility(flags);
        }
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        applySystemBarTheme("day");
    }

    public void applySystemBarTheme(String theme) {
        boolean isEvening = "evening".equals(theme);
        Window window = getWindow();
        if (webView != null) {
            webView.setBackgroundColor(Color.parseColor(isEvening ? "#141918" : "#F6F4EF"));
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController ctrl = window.getInsetsController();
            if (ctrl != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                ctrl.setSystemBarsAppearance(isEvening ? 0 : mask, mask);
            }
        } else {
            @SuppressWarnings("deprecation")
            int vis = window.getDecorView().getSystemUiVisibility();
            if (isEvening) {
                vis &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                vis &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            } else {
                vis |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                vis |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            window.getDecorView().setSystemUiVisibility(vis);
        }
    }

    private void pushInsetsFrom(WindowInsets wi) {
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;
        int topPx = 0;
        int bottomPx = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Insets sys = wi.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            topPx = sys.top;
            bottomPx = sys.bottom;
        } else {
            topPx = wi.getSystemWindowInsetTop();
            bottomPx = wi.getSystemWindowInsetBottom();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                DisplayCutout dc = wi.getDisplayCutout();
                if (dc != null) topPx = Math.max(topPx, dc.getSafeInsetTop());
            }
        }
        lastTopCssPx = Math.round(topPx / density);
        lastBottomCssPx = Math.round(bottomPx / density);
        if (pageReady) {
            evalJs("window.SteadNative && window.SteadNative.onInsets(" + lastTopCssPx + "," + lastBottomCssPx + ");");
        }
    }

    private void registerBackDispatcher() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backCallback = this::handleBackAction;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    backCallback
            );
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBackAction();
    }

    private void handleBackAction() {
        if (webView == null) {
            finish();
            return;
        }
        webView.evaluateJavascript(
                "(function(){return !!(window.SteadNative && window.SteadNative.handleBack && window.SteadNative.handleBack());})()",
                result -> {
                    if ("true".equals(result)) {
                        return;
                    }
                    if (webView.canGoBack()) {
                        webView.goBack();
                    } else {
                        moveTaskToBack(true);
                    }
                }
        );
    }

    public void handleSyncIsland(String payloadJson) {
        lastPayloadJson = payloadJson == null ? "" : payloadJson;
        IslandState parsed = IslandState.fromJson(lastPayloadJson);
        if (parsed.isEmpty()) {
            Intent stopIntent = new Intent(this, AtomicIslandService.class);
            stopIntent.setAction(AtomicIslandService.CMD_STOP);
            try {
                startService(stopIntent);
            } catch (Exception ignored) {
            }
            return;
        }
        Intent svc = new Intent(this, AtomicIslandService.class);
        svc.setAction(AtomicIslandService.CMD_SYNC);
        svc.putExtra(AtomicIslandService.EXTRA_PAYLOAD, lastPayloadJson);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(svc);
            } else {
                startService(svc);
            }
        } catch (Exception ignored) {
        }
    }

    public void handleSetOverlayEnabled(boolean enabled) {
        if (enabled && !Settings.canDrawOverlays(this)) {
            pendingOverlayEnableAfterSettings = true;
            try {
                Intent intent = new Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + getPackageName())
                );
                startActivityForResult(intent, REQ_OVERLAY_SETTINGS);
            } catch (Exception ignored) {
                pendingOverlayEnableAfterSettings = false;
            }
            return;
        }
        AtomicIslandService.setOverlayPrefEnabled(this, enabled);
        Intent svc = new Intent(this, AtomicIslandService.class);
        svc.setAction(AtomicIslandService.CMD_OVERLAY_TOGGLE);
        svc.putExtra(AtomicIslandService.EXTRA_OVERLAY_ENABLED, enabled);
        try {
            startService(svc);
        } catch (Exception ignored) {
        }
        if (enabled && !lastPayloadJson.isEmpty()) {
            handleSyncIsland(lastPayloadJson);
        }
        pushPermissionState();
    }

    public void openUsageAccessSettings() {
        try {
            Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            startActivity(intent);
        } catch (Exception ignored) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                startActivity(fallback);
            } catch (Exception ignored2) {
            }
        }
    }

    public void requestRuntimePermissions() {
        List<String> needed = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.POST_NOTIFICATIONS);
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.ACTIVITY_RECOGNITION);
            }
        }
        if (!needed.isEmpty()) {
            requestPermissions(needed.toArray(new String[0]), REQ_RUNTIME_PERMS);
        } else {
            pushPermissionState();
        }
    }

    public void performHaptic(String type) {
        try {
            Vibrator vibrator;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = getSystemService(VibratorManager.class);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            }
            if (vibrator == null || !vibrator.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                VibrationEffect effect;
                if ("success".equals(type)) {
                    effect = VibrationEffect.createWaveform(new long[]{0, 12, 42, 18}, new int[]{0, 90, 0, 140}, -1);
                } else if ("warning".equals(type)) {
                    effect = VibrationEffect.createWaveform(new long[]{0, 20, 40, 20}, new int[]{0, 140, 0, 120}, -1);
                } else if ("medium".equals(type)) {
                    effect = VibrationEffect.createOneShot(18, 120);
                } else if ("breathe".equals(type)) {
                    effect = VibrationEffect.createOneShot(10, 50);
                } else {
                    effect = VibrationEffect.createOneShot(10, 75);
                }
                vibrator.vibrate(effect);
            } else {
                @SuppressWarnings("deprecation")
                long ms = "medium".equals(type) ? 18L : 10L;
                vibrator.vibrate(ms);
            }
        } catch (Exception ignored) {
        }
    }

    private void pushPermissionState() {
        if (!pageReady) return;
        String json = SteadJsBridge.buildAndroidInfoJson(this);
        evalJs("window.SteadNative && window.SteadNative.onPermissionState(" + JSONObject.quote(json) + ");");
    }

    private void evalJs(String script) {
        if (webView == null) return;
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(script, null);
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RUNTIME_PERMS) {
            pushPermissionState();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_OVERLAY_SETTINGS) {
            if (pendingOverlayEnableAfterSettings && Settings.canDrawOverlays(this)) {
                AtomicIslandService.setOverlayPrefEnabled(this, true);
                if (!lastPayloadJson.isEmpty()) {
                    handleSyncIsland(lastPayloadJson);
                }
            }
            pendingOverlayEnableAfterSettings = false;
            pushPermissionState();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null) return;
        String type = intent.getStringExtra(IslandActionReceiver.EXTRA_TYPE);
        String action = intent.getStringExtra(IslandActionReceiver.EXTRA_ACTION);
        if (type != null && action != null) {
            if (pageReady) {
                dispatchActionToWeb(type, action);
            } else {
                pendingActionType = type;
                pendingAction = action;
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        activeInstance = new WeakReference<>(this);
        pushPermissionState();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backCallback != null) {
            try {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
            } catch (Exception ignored) {
            }
        }
        if (webView != null) {
            webView.removeJavascriptInterface("SteadAndroidBridge");
            webView.destroy();
            webView = null;
        }
        if (activeInstance.get() == this) {
            activeInstance.clear();
        }
        super.onDestroy();
    }

    public static void dispatchActionToWeb(String type, String action) {
        MainActivity act = activeInstance.get();
        if (act == null || !act.pageReady) return;
        act.evalJs("window.SteadNative && window.SteadNative.onAction("
                + JSONObject.quote(type == null ? "system" : type) + ","
                + JSONObject.quote(action == null ? "" : action) + ");");
    }

    public static void dispatchStepsToWeb(int steps, double distanceKm) {
        MainActivity act = activeInstance.get();
        if (act == null || !act.pageReady) return;
        act.evalJs("window.SteadNative && window.SteadNative.onStepUpdate("
                + steps + "," + distanceKm + ");");
    }

    private final class SteadWebViewClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (request == null || request.getUrl() == null) return null;
            return assetHandler.handleRequest(request.getUrl());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (request == null || request.getUrl() == null) return true;
            Uri uri = request.getUrl();
            if (assetHandler.isTrustedOrigin(uri)) {
                return false;
            }
            String scheme = uri.getScheme();
            if ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme) || "mailto".equalsIgnoreCase(scheme)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
            }
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            pageReady = true;
            evalJs("window.SteadNative && window.SteadNative.onInsets(" + lastTopCssPx + "," + lastBottomCssPx + ");");
            pushPermissionState();
            if (pendingActionType != null && pendingAction != null) {
                String t = pendingActionType;
                String a = pendingAction;
                pendingActionType = null;
                pendingAction = null;
                dispatchActionToWeb(t, a);
            }
        }
    }
}
