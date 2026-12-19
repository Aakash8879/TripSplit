import type { CapacitorConfig } from "@capacitor/cli";

const rawServerUrl =
  process.env.CAPACITOR_SERVER_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "";

// Avoid pointing a physical device build at localhost; fall back to Android emulator loopback.
const serverUrl =
  !rawServerUrl || rawServerUrl.includes("localhost")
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
    backgroundColor: "#222926",
    allowMixedContent: false,
  },
};

export default config;
