# Stead

*Better than yesterday. Work to live, not live to work.*

Offline-first self-development web app and **Android 16 (API 36)** APK tailored for **Vivo T3 5G (OriginOS 6)** — built with color psychology, an anti-brainrot Reality Check decoder, a 24-hour Balance Wheel, an **OriginOS 6-style camera-cutout Atomic Island**, on-device SQLite + REST sync backend, real `UsageStatsManager` screen-time & brainrot detection, Home Screen widget, Quick Settings tile, and exact daily alarms.

## Download Android 16 APK (`v2.0.0`)

- **Direct download (no login required):** [Download Stead-Android16.apk (4.9 MB)](https://raw.githubusercontent.com/kirakuzo/stead-app/main/releases/Stead-Android16.apk?v=2.0.0)
- **Release notes:** [Stead v2.0.0 Release](https://github.com/kirakuzo/stead-app/releases/tag/v2.0.0)

### APK Details
| Field | Value |
| --- | --- |
| Package | `app.stead.living` (`v2.0.0`, `versionCode 3`) |
| SDK Levels | `compileSdk 36` · `targetSdk 36` (Android 16) · `minSdk 26` (Android 8.0+) |
| Size | `5,080,499 bytes` (`4.9 MB`) |
| ABIs | Universal (pure Java/DEX + bundled offline web assets) |
| Signature | RSA 2048 (`v2 + v3` verified, same cert as `v1.0.x` — installs right over it) |
| SHA-256 | `b8138f82d3c7360ef8f7faf2e3320faf6475fceb28a205d72ad59d22b6c7377d` |

## Setup on Vivo T3 5G (OriginOS 6 / Android 16)
1. Download **`Stead-Android16.apk`** above and install right over `v1.0.1` (allow **Install unknown apps**; if Play Protect flags the self-signed certificate, tap **More details → Install anyway**).
2. Open **Stead → Rhythm → System Setup & Permission Health** (`X/8 Ready`) and tap **Grant** on:
   - **Display over other apps** (anchors the Atomic Island right around your center camera punch-hole)
   - **Notifications** & **Android 16 Live Updates** (`ACTION_APP_NOTIFICATION_PROMOTION_SETTINGS` for Origin Island / status-bar chips)
   - **Unrestricted Battery** (`ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`)
   - **Vivo Autostart & Background Power** (enable **Autostart**, set Battery to **Unrestricted**, and lock Stead in **Recents** so OriginOS 6 keeps the island alive even when you close the app)
   - **Usage Access** (unlocks real screen-time minutes, brainrot app bars, pickups, and opt-in Brainrot App Nudge)
   - **Physical Activity** (hardware step counter) & **Exact Alarms** (Work Hard-Stop, Bedtime, and Morning cues)
3. Fine-tune **Camera Punch-Hole Island Calibration**: tap **Align Guide (5s)** and adjust `Y Offset`, `Camera Gap`, `Width Scale`, and **Idle Pill on Home Screen**.
4. **Add Home Screen Widget & Quick Settings Tile**:
   - Long-press your home screen → **Widgets → Stead** (4×2 card with live stats + 1-tap `Study`/`Run`/`Detox`/`Sleep` launchers).
   - Pull down Control Center twice → **Edit** → drag **Stead Focus** into your tiles (1-tap toggles 25m Study + Phone-Away Detox Dual Island).

## Architecture
- `web/` — Vanilla ES-module SPA (color-psychology Day Clarity & Evening Rest themes, OriginOS 6 Atomic Island, Web Audio procedural soundscapes, inline SVG charts, 6 views).
- `android/` — Native Android 16 Java app (`SteadDatabase` SQLite, `PermissionsHelper`, `UsageStatsHelper`, `AlarmScheduler`, `ReminderReceiver`, `BootReceiver`, `AtomicIslandService` w/ `stopWithTask="false"` + `ProgressStyle` Live Updates v2, `IslandOverlayView` w/ real `DisplayCutout` centering, `SteadWidgetProvider`, `SteadTileService`, `StepTracker`, `SteadApp` + isolated `:crash` `CrashActivity`).
- `server.js` — Zero-dependency REST sync backend (`/api/health`, `/api/pair`, `/api/state`, `/api/sessions`, `/api/usage`, `/download/Stead-Android16.apk`, SHA-256 hashed pairing keys). *Note:* the APK enforces HTTPS-only network traffic (`cleartextTrafficPermitted="false"`), so expose your self-hosted sync server over HTTPS when syncing from your phone.
- `releases/Stead-Android16.apk` — Compiled, zipaligned, signed APK.
