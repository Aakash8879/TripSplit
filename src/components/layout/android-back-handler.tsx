"use client";

import * as React from "react";
import { closeTopDialog } from "@/lib/native-bridge";

type BackWindow = Window & { __putHisabBack?: () => boolean };

/** Lets the Android back button close an open sheet before leaving the page. */
export function AndroidBackHandler() {
  React.useEffect(() => {
    const w = window as BackWindow;
    w.__putHisabBack = closeTopDialog;
    return () => {
      delete w.__putHisabBack;
    };
  }, []);
  return null;
}
