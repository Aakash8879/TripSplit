/**
 * A short vibration for feedback on phones that support it (Android, including
 * the app). iPhones ignore it. Skipped for people who turn motion down.
 */
export function haptic(kind: "tap" | "success" | "error" = "tap"): void {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.vibrate !== "function"
  ) {
    return;
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Chrome blocks (and logs) vibration before the first tap on the page
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate(
      kind === "success" ? [12, 60, 18] : kind === "error" ? [30, 50, 30] : 10,
    );
  } catch {
    // Some browsers throw before the first tap; feedback is optional
  }
}
