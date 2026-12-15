/**
 * Navigates with a full page load, for signing in and out. Next.js keeps
 * visited pages alive while hidden, so a client-side navigation would leave
 * typed passwords and recovery codes, and the last person's data, in memory.
 */
export function loadPage(path: string) {
  window.location.assign(path);
}
