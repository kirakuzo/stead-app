# Stead for Android 16 (`app.stead.living`)

Native Android 16 (API 36) wrapper for the offline Stead web app with:
- **Android 16 Live Updates**: `Notification.ProgressStyle` segments & milestone points, `setShortCriticalText(...)` status-bar chip, and `Notification.FLAG_PROMOTED_ONGOING` (isolated inside `AtomicIslandService.Api36LiveUpdateHelper` under `Build.VERSION.SDK_INT >= 36` so API 26–35 devices fall back cleanly without `VerifyError`).
- **OriginOS 6 Floating Atomic Island Overlay**: Custom drawn obsidian capsule (`#0E1211`) via `WindowManager` (`TYPE_APPLICATION_OVERLAY`), single pill & split dual-bubble multi-activity mode, horizontal drag, tap-to-expand Atomic Card (Pause/Resume, Lap / +5m, Finish, Open), and monotonic 1s ticking while backgrounded.
- **Hardened Offline WebView**: `LocalAssetHandler` serves `assets/www/` strictly from `https://appassets.androidplatform.net/assets/www/index.html` with path-traversal protection, zero CORS issues for ES modules, `allowFileAccess=false`, `allowUniversalAccessFromFileURLs=false`, and `MIXED_CONTENT_NEVER_ALLOW`.
- **Edge-to-Edge Cutout Handling**: Pushes CSS pixel top/bottom cutout & system bar insets to `window.SteadNative.onInsets(topPx, bottomPx)` and adapts light/dark status & navigation bar icons when JS calls `setTheme("day" | "evening")`.
- **Step Counter**: `StepTracker` binds `Sensor.TYPE_STEP_COUNTER` strictly during active Run sessions with graceful no-op fallback.

## Build Toolchain
Built directly with the official Android SDK 36 toolchain (`aapt2` -> `javac --release 17` -> `d8 --min-api 26` -> `zipalign` -> `apksigner`) with zero external Maven dependencies (chosen because Maven Central returned HTTP 429 rate-limits in the build environment).

Run `./build.sh` to sync `/home/antigravity/stead/web/**` into `app/src/main/assets/www/`, compile, sign, verify, and output `/home/antigravity/stead/releases/Stead-Android16.apk`.

## Verified Android 16 (`android-36/android.jar`) APIs
- `android.app.Notification.ProgressStyle` (`setStyledByProgress`, `setProgress`, `addProgressSegment`, `addProgressPoint`, `setProgressStartIcon`)
- `android.app.Notification.ProgressStyle.Segment(int)` / `Point(int)`
- `android.app.Notification.Builder.setShortCriticalText(String)`
- `android.app.Notification.Builder.setFlag(Notification.FLAG_PROMOTED_ONGOING, true)` (`FLAG_PROMOTED_ONGOING = 262144`)
- `android.app.NotificationManager.canPostPromotedNotifications()`
- `android.app.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE` + `PROPERTY_SPECIAL_USE_FGS_SUBTYPE`
