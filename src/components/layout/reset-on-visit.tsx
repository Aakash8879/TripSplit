"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/** Starts its children fresh on every new visit; back and forward still restore them. */
export function ResetOnVisit({ children }: { children: React.ReactNode }) {
  const { bfcacheId } = useRouter();
  return <React.Fragment key={bfcacheId}>{children}</React.Fragment>;
}
