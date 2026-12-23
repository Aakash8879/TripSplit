"use client";

import * as React from "react";
import {
  readResolvedTheme,
  readThemePreference,
  setThemePreference,
  subscribeTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

const serverPreference = (): ThemePreference => "system";
const serverResolved = (): ResolvedTheme => "light";

export function useTheme() {
  const preference = React.useSyncExternalStore(
    subscribeTheme,
    readThemePreference,
    serverPreference,
  );
  const resolved = React.useSyncExternalStore(
    subscribeTheme,
    readResolvedTheme,
    serverResolved,
  );
  return { preference, resolved, setPreference: setThemePreference };
}
