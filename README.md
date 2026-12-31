# Stead

*Better than yesterday. Work to live, not live to work.*

Offline-first self-development web app and **Android 16 (API 36)** APK built with color psychology, an anti-brainrot Reality Check decoder, a 24-hour Balance Wheel, and an **OriginOS 6-style Atomic Island** for **Running**, **Health & Sleep**, **Deep Study**, and **Detox Shield**.

## Download Android 16 APK

- **Direct download (private repo, sign into GitHub as `kirakuzo`):** [Download Stead-Android16.apk](https://github.com/kirakuzo/stead-app/raw/main/releases/Stead-Android16.apk)
- **Browse file on GitHub:** [releases/Stead-Android16.apk](https://github.com/kirakuzo/stead-app/blob/main/releases/Stead-Android16.apk)

### APK Details
| Field | Value |
| --- | --- |
| Package | `app.stead.living` (`v1.0.0`, `versionCode 1`) |
| SDK Levels | `compileSdk 36` · `targetSdk 36` (Android 16) · `minSdk 26` (Android 8.0+) |
| Size | `5,030,659 bytes` (`4.8 MB`) |
| ABIs | Universal (pure Java/DEX + bundled offline web assets) |
| Signature | RSA 2048 (`v2 + v3` verified) · Non-debuggable · Non-`testOnly` |
| SHA-256 | `83304314bfab3a227768a74c68e281072398af3eb0f40c2721d8858fde700a38` |

## Install on Your Phone
1. Tap the download link above (while signed into GitHub as `kirakuzo`) to save `Stead-Android16.apk`.
2. Open the downloaded file on your Android phone and allow **Install unknown apps** if prompted. If Google Play Protect prompts because it is a self-signed build, tap **More details → Install anyway**.
3. Open **Stead → Rhythm → Android 16 Native Controls**:
   - Tap **Request Permissions** for Live Update notifications (`POST_NOTIFICATIONS`) and optional step tracking (`ACTIVITY_RECOGNITION`).
   - Toggle **Enable floating overlay capsule** and grant **Display over other apps** (`SYSTEM_ALERT_WINDOW`) to keep the obsidian OriginOS 6 Atomic Island floating over other apps.
   - Tap **Open Usage Access** for direct access to Android Digital Wellbeing / Screen Time settings.
4. All data stays 100% private and offline on your device.

## Project Structure
- `web/` — Self-contained Vanilla ES-module web application (Day Clarity & Evening Rest color-psychology themes, OriginOS 6 Atomic Island, Web Audio procedural soundscapes, inline SVG charts, 6 views).
- `android/` — Native Android 16 (API 36) Java wrapper (`LocalAssetHandler`, `SteadJsBridge`, `AtomicIslandService` with Android 16 `Notification.ProgressStyle` Live Updates + optional floating overlay capsule, `StepTracker`, adaptive & monochrome icons).
- `releases/Stead-Android16.apk` — Compiled, zipaligned, signed APK ready to install.
- `DESIGN_SYSTEM.md` — Color psychology tokens, typography, and component contracts.
- `server.js` — Minimal zero-dependency Node HTTP preview server with `/download/Stead-Android16.apk`.
