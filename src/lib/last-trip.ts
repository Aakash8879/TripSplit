/**
 * The trip you last added an expense to. Kept in a cookie (not localStorage)
 * so the Add expense page can pick it on the server, with no flicker.
 */
export const LAST_TRIP_COOKIE = "puthisab_last_trip";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function rememberLastTrip(tripId: string) {
  if (!tripId || typeof document === "undefined") return;
  document.cookie = `${LAST_TRIP_COOKIE}=${encodeURIComponent(tripId)}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${
    location.protocol === "https:" ? "; Secure" : ""
  }`;
}
