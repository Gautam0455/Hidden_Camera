# Dot Recorder

A personal Android app: a small transparent floating dot sits over every screen.
**Single-tap** = photo, **double-tap** = start/stop video. Everything is saved
locally on the phone — no backend, no database.

> ⚠️ **Expo Go will not run this app.** It needs native Android code (overlay
> window + camera foreground service), so it must be compiled as an **Expo Dev
> Build / release APK**.

---

## What's here

```
DotRecorder/
├── App.tsx                     ← navigation + permissions + native events
├── app.json                    ← Expo config, permissions, plugins
├── eas.json                    ← EAS Build profiles (APK output)
├── plugins/
│   └── withOverlay.js          ← injects SYSTEM_ALERT_WINDOW + FGS permissions
├── src/
│   ├── theme.ts                ← design tokens (ported from the HTML mock)
│   ├── components/PulseDot.tsx
│   ├── native/OverlayModule.ts ← typed JS bridge
│   └── screens/                ← Splash, Permissions, Home, Files
└── modules/overlay/            ← local Expo native module (Kotlin)
    ├── expo-module.config.json
    ├── android/
    │   ├── build.gradle        ← CameraX deps
    │   └── src/main/
    │       ├── AndroidManifest.xml          ← declares OverlayService
    │       └── java/expo/modules/overlay/
    │           ├── OverlayModule.kt         ← JS ⇄ native bridge
    │           ├── OverlayService.kt        ← floating dot + CameraX capture
    │           └── MediaPaths.kt
    └── src/OverlayModule.ts
```

---

## Prerequisites

- Node.js 18+
- An Expo account (free) — `npx expo register` or `npx expo login`
- `npm install -g eas-cli`

## 1. Install dependencies

```bash
cd DotRecorder
npm install
```

## 2a. Build the APK in the cloud (recommended — no Android Studio)

```bash
eas login
eas build --platform android --profile preview
```

EAS returns a download link for an `.apk`. Copy it to the phone, allow
"Install from unknown sources", and install.

## 2b. Or build locally (needs the Android SDK, not Android Studio)

```bash
npx expo prebuild --platform android   # generates the android/ project
npx expo run:android --variant release
```

APK: `android/app/build/outputs/apk/release/app-release.apk`.

For live JS development against an installed dev build:

```bash
npx expo start --dev-client
```

---

## First launch

1. **Splash → Get started.**
2. **Permissions:** grant Camera and Microphone in-app; tap *Display over other
   apps* — it opens system Settings, toggle **Dot Recorder** on, come back.
3. **Home → Start dot.** The floating dot appears over every screen.
   - **Single tap** → photo (short vibration)
   - **Double tap** → start / stop video (dot turns amber while recording)
   - **Drag** → move it anywhere
4. Files are saved to the app's private storage:
   - Photos: `Android/data/com.gautam.dotrecorder/files/Pictures/DotRecorder/`
   - Videos: `Android/data/com.gautam.dotrecorder/files/Movies/DotRecorder/`
   - The in-app **Saved files** screen (🗂 top-right) lists them.

---

## OS-level limitations (unavoidable)

- A **green camera dot** shows in the status bar while recording (Android 12+).
- The **foreground notification** stays visible while the dot is running.
- Not a Play Store app — personal sideload only.
- Xiaomi / OnePlus may also require **Autostart** granted manually.
- Record your own situations — covert recording of others can be illegal.
