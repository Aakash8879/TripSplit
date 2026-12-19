# Put Hisab — Android APK Guide

Put Hisab is packaged for Android using **Capacitor** (`android/` + `capacitor.config.ts`).

Because Put Hisab runs Next.js Server Components, `/api/*` routes, Prisma, and Neon Postgres on the server, the Android APK connects to your live HTTPS deployment URL (`CAPACITOR_SERVER_URL`), while keeping:
- Native Android launcher icons & splash screen (`android/app/src/main/res/`)
- Native `upi://`, `tez://`, `phonepe://`, `paytmmp://`, `bhim://` intent launching from the Settle up screen (`MainActivity.java`)
- External WhatsApp sharing (`https://wa.me/...`)
- Camera permission (`CAMERA`) for capturing receipt photos
- Offline expense queue in IndexedDB + automatic sync when signal returns

---

## Option A: Build Signed Release `.apk` & `.aab` in GitHub Actions (Recommended)

1. **Deploy the web app** to Vercel (or any HTTPS host) so you have a public URL like `https://hisab-two-olive.vercel.app`.
2. In your GitHub repo (`Aakash8879/TripSplit`), go to **Settings → Secrets and variables → Actions**:
   - Under **Variables**, ensure `CAPACITOR_SERVER_URL` is set to your `https://...` URL.
   - Under **Secrets** (recommended so all future updates keep the same signature), add:
     - `ANDROID_KEYSTORE_BASE64` — base64-encoded `.jks` / `.p12` keystore
     - `ANDROID_KEYSTORE_PASSWORD`
     - `ANDROID_KEY_ALIAS`
     - `ANDROID_KEY_PASSWORD`
3. Go to **Actions → Build Android APK → Run workflow** (or push to `android/**`).
4. Download **PutHisab-release-apk** (`app-release.apk`, signed release build with `debuggable="false"`, R8 minification, and HTTPS-only network policy) or **PutHisab-release-aab** (`app-release.aab` for Google Play Console Internal Testing).

> **Zero-Warning Alternative (PWA Install):** Opening your live HTTPS URL in **Chrome on Android → Menu → Add to Home screen → Install** installs Put Hisab as a Google-signed WebAPK with **no Play Protect / Unknown Apps warnings** and automatic updates.

---

## Option B: Build Locally on Windows

### Prerequisites
- **JDK 21** (e.g., Eclipse Temurin 21)
- **Android Studio** (or Android SDK Command-Line Tools with Platform 37 + Build-Tools)

### Steps
1. Point Capacitor at your deployed server (or `http://10.0.2.2:3000` for the Android Emulator while `npm run dev` runs on your PC):
   ```powershell
   $env:CAPACITOR_SERVER_URL="https://hisab-two-olive.vercel.app"
   npm run cap:sync
   ```
2. Build a signed release APK (set `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) or a local debug APK:
   ```powershell
   cd android
   .\gradlew.bat assembleRelease
   ```
   The release APK is written to:
   `android/app/build/outputs/apk/release/app-release.apk`
3. Or open in Android Studio to test on an emulator / build a signed release `.aab` or `.apk` for the Play Store:
   ```powershell
   npm run cap:android
   ```
