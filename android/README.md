# Stead for Android 16 & Vivo T3 5G (OriginOS 6) — v2.0.0 (`app.stead.living`)

Production native Android 16 (API 36) wrapper (`versionCode=3`, `versionName=2.0.0`) signed with the existing `keystore/stead-debug.jks` keystore so it updates cleanly over `v1.0.1` (`versionCode=2`).

## Key Native Features
- **True Center Camera Punch-Hole Atomic Island (`IslandOverlayView` + `AtomicIslandService`)**:
  - Uses `LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS` (API 30+, `SHORT_EDGES` on API 28–29) and captures real `DisplayCutout.getBoundingRectTop()` / `getBoundingRects()` coordinates stored in SQLite (`stead_local.db`).
  - Splits the capsule around a clear center camera gap (`LEFT wing`: orb + label · `CENTER`: physical lens hole · `RIGHT wing`: live timer or clock), with user `yOffsetDp`, `cameraGapDp`, `widthScale`, and a 5-second amber dashed **Alignment Guide**.
  - **Idle Home-Screen Pill**: When enabled, stays calmly around the punch-hole with a live clock and expands into a 1-tap `Study / Run / Detox / Sleep / Open` quick launcher.
  - **Persistence & Task Removal Survival**: `android:stopWithTask="false"`, `START_REDELIVER_INTENT`, `PendingIntent.getForegroundService` restart in `onTaskRemoved()`, and `BootReceiver` restore across reboots and upgrades.
  - **Brainrot App Nudge**: Opt-in 4s foreground check (screen-on only, 60s per-app cooldown) when Detox or Study is active, showing a calm `"Pause <App>?"` prompt with 1-tap `"Back to Stead"`.
- **Android 16 Live Updates v2**:
  - Uses fresh channel `stead_live_updates_v2` (`IMPORTANCE_DEFAULT`, muted: no sound/vibration), NO `setColorized(true)`, `Notification.ProgressStyle` segments & milestone points, `setShortCriticalText`, `FLAG_PROMOTED_ONGOING`, chronometer countdown/count-up, and reports real `hasPromotableCharacteristics()` & `canPostPromotedNotifications()`.
- **Local SQLite (`SteadDatabase` — `stead_local.db`)**: Stores full JS state snapshots (`dbSaveState`/`dbLoadState`), active `IslandState`, `IslandConfig`, `AlarmsConfig`, `CutoutMetrics`, pending widget/QS tile actions, and `UsageStats` snapshots.
- **Real Screen-Time & Brainrot Detection (`UsageStatsHelper`)**: Uses `UsageStatsManager.queryEvents()` for non-double-counted Today & Yesterday foreground minutes, pickups, and distracting-app bars — zero `QUERY_ALL_PACKAGES` (Play Store-safe `<queries>` list + built-in label map).
- **8-Point Permission Health Center (`PermissionsHelper`)**: Covers Notifications, Live Updates (`ACTION_APP_NOTIFICATION_PROMOTION_SETTINGS` + `EXTRA_APP_PACKAGE`), Display Over Other Apps, Usage Access, Battery Optimization Exemption, Exact Alarms, Activity Recognition, and Vivo/iQOO Autostart (`com.vivo.permissionmanager` / `com.iqoo.secure` with safe fallback to App Info).
- **Daily Rhythm Alarms (`AlarmScheduler` + `ReminderReceiver` + `BootReceiver`)**: Work Hard-Stop, Bedtime Wind-Down, and Morning Phone-Free notifications using `setExactAndAllowWhileIdle` when allowed and safe fallback otherwise.
- **Home Screen Widget (`SteadWidgetProvider`) & Quick Settings Tile (`SteadTileService`)**: 4×2 Alabaster Daily Compass widget with Today metrics + 1-tap `Study / Run / Detox / Sleep` launchers, plus a `"Stead Focus"` QS tile toggling a 25m Study + Detox Dual Island.
- **API 26–36 Safety**: All API 28/29/30/31/33/36 classes and methods are isolated inside nested `Api*Helper` classes (0 unguarded refs verified via `dexdump`). `SteadApp` + isolated `:crash` `CrashActivity` + standalone vector `ic_splash_mark.xml` + `values-v29/` styles preserved from `v1.0.1`.

## Build
Run `./build.sh` (official Android SDK 36 `aapt2` -> `javac --release 17` -> `d8 --min-api 26` -> `zipalign` -> `apksigner`, zero Maven dependencies). Outputs `/home/antigravity/stead/releases/Stead-Android16.apk`.

## Cross-Device Sync Server Note
`network_security_config.xml` enforces `cleartextTrafficPermitted="false"`, so connect the Android APK to an HTTPS sync endpoint (e.g. Cloud Run or HTTPS reverse proxy).
