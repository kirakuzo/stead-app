# Stead

*Better than yesterday. Work to live, not live to work.*

Offline-first self-development web app and **Android 16 (API 36)** APK tailored for **Vivo T3 5G (OriginOS 6)** — featuring **native Vivo Origin Island sync** (`notification.superx.*`), zero-inset camera cutout alignment, color psychology, an anti-brainrot Reality Check decoder, a 24-hour Balance Wheel, on-device SQLite + REST sync backend, real `UsageStatsManager` screen-time & brainrot detection, Home Screen widget, Quick Settings tile, and exact daily alarms.

## Download Android 16 APK (`v2.1.0`)

- **Direct download (no login required):** [Download Stead-Android16.apk (4.9 MB)](https://raw.githubusercontent.com/kirakuzo/stead-app/main/releases/Stead-Android16.apk?v=2.1.0)
- **Release notes:** [Stead v2.1.0 Release](https://github.com/kirakuzo/stead-app/releases/tag/v2.1.0)

### APK Details
| Field | Value |
| --- | --- |
| Package | `app.stead.living` (`v2.1.0`, `versionCode 4`) |
| SDK Levels | `compileSdk 36` · `targetSdk 36` (Android 16) · `minSdk 26` (Android 8.0+) |
| Size | `5,084,595 bytes` (`4.9 MB`) |
| ABIs | Universal (pure Java/DEX + bundled offline web assets) |
| Signature | RSA 2048 (`v2 + v3` verified, same cert as `v1.0.x` / `v2.0.0` — installs right over it) |
| SHA-256 | `8465d40be8634e8677c9c0fe0b80a7078c2fc6794ec96aa3d307d6fac6aa7d96` |

## What's New in `v2.1.0`
- **Native Vivo OriginOS 6 Origin Island Sync (`OriginIslandSender.java`)**: Uses Vivo's SuperX notification extras (`notification.superx.*` / `island.superx.*`, scene `TRAIN`, shared `Icon` instance, `setSuperXInfosSceneList` registration, ~10s throttle, and graceful `operation = 2` unmount) to drive the **real built-in Origin Island** around the front camera cutout instead of drawing a separate floating window below it.
- **No Duplicate Floating Pill by Default**: On Vivo/iQOO devices, `Auto` mode selects **Origin Island Sync** and automatically hides the floating overlay window so you never see a second capsule underneath Origin Island.
- **Zero-Inset Custom Overlay Fix**: Calls `setFitInsetsTypes(0)`, `setFitInsetsSides(0)`, and `setFitInsetsIgnoringVisibility(true)` (isolated inside `Api30CutoutModeHelper`) so if you pick **Custom Overlay** or **Both**, the capsule anchors right onto the camera lens instead of being pushed down below the status bar.
- **Origin Island Controls in Rhythm**: New **Island Mode** selector (`Auto`, `Origin Island`, `Live Update`, `Custom Overlay`, `Both`), **Origin Island Template** selector (`Auto`, `Progress Ring`, `Rhythm Wave`, `Capsule Pill`, `Text & Icon`), **Test Origin Island (15s)** button, and **Origin Island Settings** shortcut.

> **Note:** Vivo's OriginOS SuperX renderer is closed-source and varies slightly by firmware build. Tap **Stead → Rhythm → Test Origin Island (15s)** right after installing; if your firmware suppresses the `TRAIN` scene pill, **Live Update** and the now-zero-inset **Custom Overlay** modes are right beside it.

## Setup on Vivo T3 5G (OriginOS 6 / Android 16)
1. Download **`Stead-Android16.apk`** above and install right over `v2.0.0` (allow **Install unknown apps**; if Play Protect flags the self-signed certificate, tap **More details → Install anyway**).
2. Open **Stead → Rhythm → Origin Island & Punch-Hole Controls** and tap **Test Origin Island (15s)**.
3. Tap **Origin Island Settings** if needed to verify Origin Island / Live notifications are enabled for Stead.
4. Complete the **System Setup & Permission Health** checklist (`X/8 Ready`): enable **Autostart**, set Battery to **Unrestricted**, and lock Stead in **Recents**.

## Architecture
- `web/` — Vanilla ES-module SPA (color-psychology Day Clarity & Evening Rest themes, OriginOS 6 Atomic Island, Web Audio procedural soundscapes, inline SVG charts, 6 views).
- `android/` — Native Android 16 Java app (`OriginIslandSender`, `SteadDatabase` SQLite, `PermissionsHelper`, `UsageStatsHelper`, `AlarmScheduler`, `ReminderReceiver`, `BootReceiver`, `AtomicIslandService` w/ `stopWithTask="false"` + `ProgressStyle` Live Updates v2, `IslandOverlayView` w/ real `DisplayCutout` centering & zero-inset API 30+ helper, `SteadWidgetProvider`, `SteadTileService`, `StepTracker`, `SteadApp` + isolated `:crash` `CrashActivity`).
- `server.js` — Zero-dependency REST sync backend (`/api/health`, `/api/pair`, `/api/state`, `/api/sessions`, `/api/usage`, `/download/Stead-Android16.apk`, SHA-256 hashed pairing keys). *Note:* the APK enforces HTTPS-only network traffic (`cleartextTrafficPermitted="false"`), so expose your self-hosted sync server over HTTPS when syncing from your phone.
- `releases/Stead-Android16.apk` — Compiled, zipaligned, signed APK.
