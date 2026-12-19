# Put Hisab — Android APK Guide

Put Hisab is packaged for Android using **Capacitor** (`android/` + `capacitor.config.ts`).

Because Put Hisab runs Next.js Server Components, `/api/*` routes, Prisma, and Neon Postgres on the server, the Android APK connects to your live HTTPS deployment URL (`CAPACITOR_SERVER_URL`), while keeping:
- Native Android launcher icons & splash screen (`android/app/src/main/res/`)
- Native `upi://`, `tez://`, `phonepe://`, `paytmmp://`, `bhim://` intent launching from the Settle up screen (`MainActivity.java`)
- External WhatsApp sharing (`https://wa.me/...`)
- Camera permission (`CAMERA`) for capturing receipt photos
- Offline expense queue in IndexedDB + automatic sync when signal returns

---

## Option A: Build the `.apk` in the Cloud with GitHub Actions (No Local Android Studio Needed)

1. **Deploy the web app** to Vercel (or any HTTPS host) so you have a public URL like `https://put-hisab.vercel.app`.
2. In your GitHub repo (`Aakash8879/TripSplit`):
   - Go to **Settings → Secrets and variables → Actions → Variables** and create a variable named `CAPACITOR_SERVER_URL` set to your `https://...` URL.
3. Go to **Actions → Build Android APK → Run workflow** (you can also pass `server_url` directly in the run dialog).
4. Once finished, download **PutHisab-debug-apk** from the workflow run's **Artifacts** and install `app-debug.apk` on any Android phone.

---

## Option B: Build the `.apk` Locally on Windows

### Prerequisites
- **JDK 21** (e.g., Eclipse Temurin 21)
- **Android Studio** (or Android SDK Command-Line Tools with Platform 37 + Build-Tools)

### Steps
1. Point Capacitor at your deployed server (or `http://10.0.2.2:3000` for the Android Emulator while `npm run dev` runs on your PC):
   ```powershell
   $env:CAPACITOR_SERVER_URL="https://your-deployed-app.vercel.app"
   npm run cap:sync
   ```
2. Build the debug APK:
   ```powershell
   cd android
   .\gradlew.bat assembleDebug
   ```
   The output APK is written to:
   `android/app/build/outputs/apk/debug/app-debug.apk`
3. Or open in Android Studio to test on an emulator / build a signed release `.aab` or `.apk` for the Play Store:
   ```powershell
   npm run cap:android
   ```
