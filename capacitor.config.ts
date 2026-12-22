import type { CapacitorConfig } from "@capacitor/cli";

const rawServerUrl =
  process.env.CAPACITOR_SERVER_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "https://hisab-two-olive.vercel.app";

// Avoid pointing a physical device build at localhost; fall back to Android emulator loopback when requested.
const serverUrl = rawServerUrl.includes("localhost")
  ? "http://10.0.2.2:3000"
  : rawServerUrl.replace(/\/$/, "");

const config: CapacitorConfig = {
  appId: "com.puthisab.app",
  appName: "Put Hisab",
  webDir: "capacitor-www",
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
    errorPath: "index.html",
  },
  android: {
    backgroundColor: "#046A4A",
    allowMixedContent: false,
  },
};

export default config;
