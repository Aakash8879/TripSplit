/**
 * Light / dark appearance. The choice lives in localStorage so the script in
 * the root layout can apply it before the first paint (no white flash at night).
 */
export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "puthisab:theme";
const THEME_EVENT = "puthisab:theme-change";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

/**
 * Runs inline in <head>. Keep it tiny, dependency-free, and in sync with
 * `applyTheme` below. It also follows the phone when the choice is "system".
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,k=${JSON.stringify(
  THEME_STORAGE_KEY,
)},m=window.matchMedia("(prefers-color-scheme: dark)");function a(){var p=null;try{p=localStorage.getItem(k)}catch(e){}var t=p==="dark"||(p!=="light"&&m.matches)?"dark":"light";d.dataset.theme=t;d.style.colorScheme=t}a();m.addEventListener("change",function(){a();window.dispatchEvent(new Event(${JSON.stringify(
  THEME_EVENT,
)}))})}catch(e){}})();`;

function systemPrefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function readThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") return prefersDark ? "dark" : "light";
  return preference;
}

function applyTheme(preference: ThemePreference) {
  const theme = resolveTheme(preference, systemPrefersDark());
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export function setThemePreference(preference: ThemePreference) {
  try {
    if (preference === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Private mode: the choice still applies until the page reloads
  }
  applyTheme(preference);
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** For useSyncExternalStore: fires on this tab's changes, other tabs, and the phone's setting. */
export function subscribeTheme(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_STORAGE_KEY) return;
    applyTheme(readThemePreference());
    onChange();
  };
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function readResolvedTheme(): ResolvedTheme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
