"use client";

import * as React from "react";
import { formatMinorCurrency } from "@/lib/utils";

const DURATION_MS = 600;

/**
 * An amount that counts to its new value when it changes (after an expense or
 * a payment). The first render shows the value as is, and reduced motion skips
 * the count entirely.
 */
export function AnimatedMoney({
  amountMinor,
  currency,
}: {
  amountMinor: number;
  currency: string;
}) {
  const [shown, setShown] = React.useState(amountMinor);
  const shownRef = React.useRef(amountMinor);

  React.useEffect(() => {
    const from = shownRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from === amountMinor || reduced) {
      shownRef.current = amountMinor;
      const id = requestAnimationFrame(() => setShown(amountMinor));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    let id = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = Math.round(from + (amountMinor - from) * eased);
      shownRef.current = value;
      setShown(value);
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [amountMinor]);

  return (
    <>
      <span aria-hidden="true">{formatMinorCurrency(shown, currency)}</span>
      <span className="sr-only">{formatMinorCurrency(amountMinor, currency)}</span>
    </>
  );
}
