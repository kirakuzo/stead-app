package app.stead.living;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.List;

/**
 * Hardened Main Activity (v2.0.0) hosting the offline Stead web app inside an HTTPS-origin WebView.
 * All API 28/29/30/31/33+ framework classes are isolated behind version-gated static helper
 * classes so MainActivity loads safely across Android 8.0 through Android 16+.
 */
public final class MainActivity extends Activity {

    private static final String TAG = "SteadMain";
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
    private String pendingIslandStateJson = null;
    // Stored as Object so API 26–32 ART never resolves android.window.OnBackInvokedCallback
    private Object backCallbackToken = null;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            setTheme(R.style.Theme_Stead);
        } catch (Throwable t) {
            Log.w(TAG, "setTheme failed", t);
        }
        activeInstance = new WeakReference<>(this);

        try {
            assetHandler = new LocalAssetHandler(this);
            SteadDatabase.getInstance(this); // Warm SQLite early
            AlarmScheduler.scheduleFromSaved(this);

            webView = new WebView(this);
            webView.setBackgroundColor(Color.parseColor("#F6F4EF"));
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
            webView.setWebChromeClient(new SteadWebChromeClient());

            webView.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                try {
                    pushInsetsFrom(windowInsets);
                } catch (Throwable t) {
                    Log.w(TAG, "pushInsetsFrom failed", t);
                }
                return windowInsets;
            });

            setContentView(webView);
            configureEdgeToEdge();
            registerBackDispatcher();

            if (savedInstanceState == null) {
                webView.loadUrl(LocalAssetHandler.START_URL);
            } else {
                try {
                    webView.restoreState(savedInstanceState);
                } catch (Throwable ignored) {
                    webView.loadUrl(LocalAssetHandler.START_URL);
                }
            }
            handleIncomingIntent(getIntent());
        } catch (Throwable t) {
            Log.e(TAG, "Fatal launch error", t);
            showInlineErrorFallback(t);
        }
    }

    private void showInlineErrorFallback(Throwable t) {
        final String report = SteadApp.formatCrashReport(Thread.currentThread(), t);
        final float dp = getResources().getDisplayMetrics().density;
        final int pad = Math.round(20f * dp);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#F6F4EF"));
        root.setPadding(pad, Math.round(48f * dp), pad, pad);

        TextView title = new TextView(this);
        title.setText("Could not start Stead");
        title.setTextColor(Color.parseColor("#1C2422"));
        title.setTextSize(20f);
        title.setTypeface(Typeface.SERIF, Typeface.BOLD);
        root.addView(title);

        TextView hint = new TextView(this);
        hint.setText("Please copy these details or update Android System WebView from the Play Store.");
        hint.setTextColor(Color.parseColor("#586360"));
        hint.setTextSize(14f);
        LinearLayout.LayoutParams hintLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        hintLp.topMargin = Math.round(8f * dp);
        hintLp.bottomMargin = Math.round(12f * dp);
        root.addView(hint, hintLp);

        Button copyBtn = new Button(this);
        copyBtn.setText("Copy Error");
        copyBtn.setBackgroundColor(Color.parseColor("#1F6F63"));
        copyBtn.setTextColor(Color.WHITE);
        copyBtn.setOnClickListener(v -> {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) {
                cm.setPrimaryClip(ClipData.newPlainText("Stead Launch Error", report));
                Toast.makeText(this, "Error details copied", Toast.LENGTH_SHORT).show();
            }
        });
        root.addView(copyBtn);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.WHITE);
        TextView trace = new TextView(this);
        trace.setText(report);
        trace.setTextColor(Color.parseColor("#1C2422"));
        trace.setTextSize(11f);
        trace.setTypeface(Typeface.MONOSPACE);
        trace.setTextIsSelectable(true);
        int inner = Math.round(12f * dp);
        trace.setPadding(inner, inner, inner, inner);
        scroll.addView(trace);
        LinearLayout.LayoutParams scrollLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        scrollLp.topMargin = Math.round(12f * dp);
        root.addView(scroll, scrollLp);

        setContentView(root);
    }

    private void configureEdgeToEdge() {
        try {
            Window window = getWindow();
            if (window == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Api30WindowHelper.setEdgeToEdge(window);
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
        } catch (Throwable t) {
            Log.w(TAG, "configureEdgeToEdge skipped", t);
        }
    }

    public void applySystemBarTheme(String theme) {
        try {
            boolean isEvening = "evening".equals(theme);
            Window window = getWindow();
            if (webView != null) {
                webView.setBackgroundColor(Color.parseColor(isEvening ? "#141918" : "#F6F4EF"));
            }
            if (window == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Api30WindowHelper.applyLightBars(window, !isEvening);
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
        } catch (Throwable t) {
            Log.w(TAG, "applySystemBarTheme skipped", t);
        }
    }

    private void pushInsetsFrom(WindowInsets wi) {
        if (wi == null) return;
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;
        int topPx = 0;
        int bottomPx = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            int[] pair = Api30WindowHelper.extractInsets(wi);
            topPx = pair[0];
            bottomPx = pair[1];
        } else {
            topPx = wi.getSystemWindowInsetTop();
            bottomPx = wi.getSystemWindowInsetBottom();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                topPx = Math.max(topPx, Api28CutoutHelper.safeInsetTop(wi));
            }
        }

        // Capture real DisplayCutout camera punch-hole coordinates for AtomicIslandService
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            int screenW = getResources().getDisplayMetrics().widthPixels;
            IslandState.CutoutMetrics cm = Api28CutoutHelper.extractMetrics(wi, screenW);
            SteadDatabase.getInstance(this).put(SteadDatabase.KEY_CUTOUT_METRICS, cm.toJson());
        }

        lastTopCssPx = Math.round(topPx / density);
        lastBottomCssPx = Math.round(bottomPx / density);
        if (pageReady) {
            evalJs("window.SteadNative && window.SteadNative.onInsets(" + lastTopCssPx + "," + lastBottomCssPx + ");");
        }
    }

    private void registerBackDispatcher() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            try {
                backCallbackToken = Api33BackHelper.register(this, this::handleBackAction);
            } catch (Throwable t) {
                Log.w(TAG, "registerBackDispatcher skipped", t);
            }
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
        try {
            webView.evaluateJavascript(
                    "(function(){return !!(window.SteadNative && window.SteadNative.handleBack && window.SteadNative.handleBack());})()",
                    result -> {
                        if ("true".equals(result)) {
                            return;
                        }
                        if (webView != null && webView.canGoBack()) {
                            webView.goBack();
                        } else {
                            moveTaskToBack(true);
                        }
                    }
            );
        } catch (Throwable t) {
            moveTaskToBack(true);
        }
    }

    public void handleSyncIsland(String payloadJson) {
        lastPayloadJson = payloadJson == null ? "" : payloadJson;
        IslandState parsed = IslandState.fromJson(lastPayloadJson);
        IslandState.IslandConfig cfg = IslandState.IslandConfig.fromJson(
                SteadDatabase.getInstance(this).get(SteadDatabase.KEY_ISLAND_CONFIG, "")
        );
        boolean keepIdle = cfg.idlePillEnabled && AtomicIslandService.isOverlayPrefEnabled(this) && Settings.canDrawOverlays(this);

        if (parsed.isEmpty() && !keepIdle) {
            Intent stopIntent = new Intent(this, AtomicIslandService.class);
            stopIntent.setAction(AtomicIslandService.CMD_STOP);
            try {
                startService(stopIntent);
            } catch (Throwable ignored) {
            }
            return;
        }

        Intent svc = new Intent(this, AtomicIslandService.class);
        svc.setAction(AtomicIslandService.CMD_SYNC);
        svc.putExtra(AtomicIslandService.EXTRA_PAYLOAD, lastPayloadJson);
        startServiceCompat(svc);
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
            } catch (Throwable ignored) {
                pendingOverlayEnableAfterSettings = false;
            }
            return;
        }
        AtomicIslandService.setOverlayPrefEnabled(this, enabled);
        Intent svc = new Intent(this, AtomicIslandService.class);
        svc.setAction(AtomicIslandService.CMD_OVERLAY_TOGGLE);
        svc.putExtra(AtomicIslandService.EXTRA_OVERLAY_ENABLED, enabled);
        startServiceCompat(svc);
        pushPermissionState();
    }

    public void handleSetIslandConfig(String configJson) {
        if (configJson == null || configJson.trim().isEmpty()) return;
        IslandState.IslandConfig cfg = IslandState.IslandConfig.fromJson(configJson);
        SteadDatabase.getInstance(this).put(SteadDatabase.KEY_ISLAND_CONFIG, cfg.toJson());
        Intent svc = new Intent(this, AtomicIslandService.class);
        svc.setAction(AtomicIslandService.CMD_CONFIG);
        svc.putExtra(AtomicIslandService.EXTRA_CONFIG, cfg.toJson());
        if (cfg.idlePillEnabled && AtomicIslandService.isOverlayPrefEnabled(this) && Settings.canDrawOverlays(this)) {
            startServiceCompat(svc);
        } else {
            try {
                startService(svc);
            } catch (Throwable ignored) {
            }
        }
    }

    public void handleShowAlignmentGuide(int durationMs) {
        if (!Settings.canDrawOverlays(this)) {
            PermissionsHelper.openOverlaySettings(this);
            return;
        }
        AtomicIslandService.setOverlayPrefEnabled(this, true);
        Intent svc = new Intent(this, AtomicIslandService.class);
        svc.setAction(AtomicIslandService.CMD_ALIGN_GUIDE);
        svc.putExtra(AtomicIslandService.EXTRA_GUIDE_MS, durationMs > 0 ? durationMs : 5000);
        startServiceCompat(svc);
    }

    private void startServiceCompat(Intent svc) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(svc);
            } else {
                startService(svc);
            }
        } catch (Throwable ignored) {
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
            try {
                requestPermissions(needed.toArray(new String[0]), REQ_RUNTIME_PERMS);
            } catch (Throwable ignored) {
            }
        } else {
            pushPermissionState();
        }
    }

    public void performHaptic(String type) {
        try {
            Vibrator vibrator = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    ? Api31HapticHelper.defaultVibrator(this)
                    : (Vibrator) getSystemService(VIBRATOR_SERVICE);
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
        } catch (Throwable ignored) {
        }
    }

    private void pushPermissionState() {
        if (!pageReady) return;
        try {
            String json = SteadJsBridge.buildAndroidInfoJson(this);
            evalJs("window.SteadNative && window.SteadNative.onPermissionState(" + JSONObject.quote(json) + ");");
        } catch (Throwable ignored) {
        }
    }

    private void pushUsageSnapshot() {
        if (!pageReady || !PermissionsHelper.isUsageStatsGranted(this)) return;
        new Thread(() -> {
            try {
                String json = UsageStatsHelper.queryUsageSnapshotJson(MainActivity.this);
                evalJs("window.SteadNative && window.SteadNative.onUsageStats && window.SteadNative.onUsageStats("
                        + JSONObject.quote(json) + ");");
            } catch (Throwable ignored) {
            }
        }).start();
    }

    private void evalJs(String script) {
        if (webView == null) return;
        runOnUiThread(() -> {
            if (webView != null) {
                try {
                    webView.evaluateJavascript(script, null);
                } catch (Throwable ignored) {
                }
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
                Intent svc = new Intent(this, AtomicIslandService.class);
                svc.setAction(AtomicIslandService.CMD_OVERLAY_TOGGLE);
                svc.putExtra(AtomicIslandService.EXTRA_OVERLAY_ENABLED, true);
                startServiceCompat(svc);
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

        String quickType = intent.getStringExtra(SteadWidgetProvider.EXTRA_QUICK_START_TYPE);
        if (quickType != null && !quickType.isEmpty()) {
            String norm = IslandState.normalizeType(quickType);
            int target = "run".equals(norm) ? 0 : ("sleep".equals(norm) ? 1800 : ("detox".equals(norm) ? 900 : 1500));
            String json = "{\"action\":\"start\",\"type\":\"" + norm + "\",\"targetSec\":" + target
                    + ("study".equals(norm) ? ",\"phoneAway\":true" : "") + "}";
            IslandState quickState = "study".equals(norm)
                    ? IslandState.createStudyDetoxDual()
                    : IslandState.createQuickSingle(norm);
            handleSyncIsland(quickState.toJson());
            if (pageReady) {
                dispatchIslandStateChange(json);
            } else {
                pendingIslandStateJson = json;
            }
            intent.removeExtra(SteadWidgetProvider.EXTRA_QUICK_START_TYPE);
            return;
        }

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
        pushUsageSnapshot();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            try {
                webView.saveState(outState);
            } catch (Throwable ignored) {
            }
        }
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backCallbackToken != null) {
            try {
                Api33BackHelper.unregister(this, backCallbackToken);
            } catch (Throwable ignored) {
            }
            backCallbackToken = null;
        }
        if (webView != null) {
            try {
                webView.removeJavascriptInterface("SteadAndroidBridge");
                webView.destroy();
            } catch (Throwable ignored) {
            }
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

    public static void dispatchBrainrotNudge(String packageName, String label) {
        MainActivity act = activeInstance.get();
        if (act == null || !act.pageReady) return;
        act.evalJs("window.SteadNative && window.SteadNative.onBrainrotNudge && window.SteadNative.onBrainrotNudge("
                + JSONObject.quote(packageName == null ? "" : packageName) + ","
                + JSONObject.quote(label == null ? "App" : label) + ");");
    }

    public static void dispatchIslandStateChange(String json) {
        MainActivity act = activeInstance.get();
        if (act == null || !act.pageReady || json == null) return;
        act.evalJs("window.SteadNative && window.SteadNative.onIslandStateChange && window.SteadNative.onIslandStateChange("
                + JSONObject.quote(json) + ");");
    }

    private final class SteadWebChromeClient extends WebChromeClient {
        @Override
        public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
            if (consoleMessage != null) {
                Log.d(TAG, "[Web] " + consoleMessage.messageLevel() + ": "
                        + consoleMessage.message() + " (" + consoleMessage.sourceId() + ":" + consoleMessage.lineNumber() + ")");
            }
            return true;
        }
    }

    private final class SteadWebViewClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (request == null || request.getUrl() == null || assetHandler == null) return null;
            try {
                return assetHandler.handleRequest(request.getUrl());
            } catch (Throwable t) {
                Log.w(TAG, "Asset intercept failed: " + request.getUrl(), t);
                return null;
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (request == null || request.getUrl() == null) return true;
            Uri uri = request.getUrl();
            if (assetHandler != null && assetHandler.isTrustedOrigin(uri)) {
                return false;
            }
            String scheme = uri.getScheme();
            if ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme) || "mailto".equalsIgnoreCase(scheme)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Throwable ignored) {
                }
            }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            super.onReceivedError(view, request, error);
            if (request != null && request.isForMainFrame()) {
                Log.e(TAG, "Main frame load error: " + (error != null ? error.getDescription() : "unknown"));
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            Log.e(TAG, "WebView render process gone; recreating activity");
            if (webView != null) {
                try {
                    webView.destroy();
                } catch (Throwable ignored) {
                }
                webView = null;
            }
            recreate();
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            pageReady = true;
            evalJs("window.SteadNative && window.SteadNative.onInsets(" + lastTopCssPx + "," + lastBottomCssPx + ");");
            pushPermissionState();
            pushUsageSnapshot();

            // Flush widget / Quick Settings tile / notification actions queued before page loaded
            if (pendingIslandStateJson != null) {
                String j = pendingIslandStateJson;
                pendingIslandStateJson = null;
                dispatchIslandStateChange(j);
            } else {
                String dbPending = SteadDatabase.getInstance(MainActivity.this).get(SteadDatabase.KEY_PENDING_ISLAND_ACTION, "");
                if (dbPending != null && !dbPending.isEmpty()) {
                    SteadDatabase.getInstance(MainActivity.this).remove(SteadDatabase.KEY_PENDING_ISLAND_ACTION);
                    dispatchIslandStateChange(dbPending);
                }
            }
            if (pendingActionType != null && pendingAction != null) {
                String t = pendingActionType;
                String a = pendingAction;
                pendingActionType = null;
                pendingAction = null;
                dispatchActionToWeb(t, a);
            }
        }
    }

    // --- Strictly isolated API-level helper classes ---

    private static final class Api28CutoutHelper {
        static int safeInsetTop(WindowInsets wi) {
            DisplayCutout dc = wi.getDisplayCutout();
            return dc != null ? dc.getSafeInsetTop() : 0;
        }

        static IslandState.CutoutMetrics extractMetrics(WindowInsets wi, int screenWidthPx) {
            DisplayCutout dc = wi.getDisplayCutout();
            if (dc == null) return IslandState.CutoutMetrics.none();
            Rect topRect = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Rect r = Api29CutoutTopHelper.boundingRectTop(dc);
                if (r != null && !r.isEmpty()) topRect = r;
            }
            if (topRect == null) {
                List<Rect> rects = dc.getBoundingRects();
                if (rects != null) {
                    for (Rect r : rects) {
                        if (r != null && !r.isEmpty() && r.top <= dc.getSafeInsetTop() + 40) {
                            topRect = r;
                            break;
                        }
                    }
                }
            }
            if (topRect != null) {
                return new IslandState.CutoutMetrics(
                        true,
                        topRect.centerX(),
                        topRect.top,
                        topRect.bottom,
                        topRect.width(),
                        topRect.height()
                );
            }
            int safeTop = dc.getSafeInsetTop();
            if (safeTop > 0) {
                return new IslandState.CutoutMetrics(true, screenWidthPx / 2, 0, safeTop, 0, safeTop);
            }
            return IslandState.CutoutMetrics.none();
        }
    }

    private static final class Api29CutoutTopHelper {
        static Rect boundingRectTop(DisplayCutout dc) {
            return dc.getBoundingRectTop();
        }
    }

    private static final class Api30WindowHelper {
        static void setEdgeToEdge(Window window) {
            window.setDecorFitsSystemWindows(false);
        }

        static void applyLightBars(Window window, boolean light) {
            WindowInsetsController ctrl = window.getInsetsController();
            if (ctrl != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                ctrl.setSystemBarsAppearance(light ? mask : 0, mask);
            }
        }

        static int[] extractInsets(WindowInsets wi) {
            Insets sys = wi.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            return new int[]{sys.top, sys.bottom};
        }
    }

    private static final class Api31HapticHelper {
        static Vibrator defaultVibrator(Context context) {
            VibratorManager vm = context.getSystemService(VibratorManager.class);
            return vm != null ? vm.getDefaultVibrator() : null;
        }
    }

    private static final class Api33BackHelper {
        static Object register(Activity activity, Runnable handler) {
            OnBackInvokedCallback cb = handler::run;
            activity.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    cb
            );
            return cb;
        }

        static void unregister(Activity activity, Object token) {
            if (token instanceof OnBackInvokedCallback) {
                activity.getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) token);
            }
        }
    }
}
