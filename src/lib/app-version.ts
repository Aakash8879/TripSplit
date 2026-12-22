"use client";

import * as React from "react";
import { getAndroidApp, isAndroidApp } from "@/lib/native-bridge";

export const APP_WEB_VERSION = "1.0.0";

const subscribeNever = () => () => {};

function getVersionSnapshot(): string {
  if (typeof window === "undefined") {
    return `web:${APP_WEB_VERSION}`;
  }
  if (isAndroidApp()) {
    const bridge = getAndroidApp();
    const name = bridge?.getVersionName() || "1.0";
    const code = bridge?.getVersionCode() ?? 0;
    return `apk:${name}:${code}`;
  }
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches
    ? "pwa"
    : "web";
  return `${standalone}:${APP_WEB_VERSION}`;
}

export interface AppVersionInfo {
  isNativeApp: boolean;
  isPwa: boolean;
  versionName: string;
  versionCode: number | null;
  label: string;
}

export function useAppVersion(): AppVersionInfo {
  const snapshot = React.useSyncExternalStore(
    subscribeNever,
    getVersionSnapshot,
    () => `web:${APP_WEB_VERSION}`,
  );
  const [kind, name, codeStr] = snapshot.split(":");
  const code = codeStr ? Number(codeStr) : null;
  if (kind === "apk") {
    const displayVersion = name.startsWith("v") ? name : `v${name}`;
    return {
      isNativeApp: true,
      isPwa: false,
      versionName: name,
      versionCode: code && code > 0 ? code : null,
      label:
        code && code > 0
          ? `${displayVersion} (build ${code})`
          : `${displayVersion} (Android)`,
    };
  }
  return {
    isNativeApp: false,
    isPwa: kind === "pwa",
    versionName: APP_WEB_VERSION,
    versionCode: null,
    label: `v${APP_WEB_VERSION}${kind === "pwa" ? " (App)" : " (Web)"}`,
  };
}
