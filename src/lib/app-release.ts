/**
 * Android app updates. CI publishes each signed APK as a GitHub Release
 * tagged `android-<versionCode>` with a `PutHisab.apk` asset; the app compares
 * that number with its own versionCode.
 */

export const APP_RELEASE_REPO =
  process.env.APP_RELEASE_REPO?.trim() || "Aakash8879/TripSplit";

export const APK_ASSET_NAME = "PutHisab.apk";

export interface AppRelease {
  versionCode: number;
  versionName: string;
  downloadUrl: string;
  /** APK size in bytes, when GitHub reports it. */
  sizeBytes: number | null;
  publishedAt: string;
  notes: string;
}

interface GitHubRelease {
  tag_name?: unknown;
  name?: unknown;
  body?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  published_at?: unknown;
  assets?: unknown;
}

const TAG = /^android-(\d{1,9})$/;
const MAX_NOTES = 500;

/** The only place an update may come from; the Android app checks this too. */
export function releaseDownloadPrefix(repo = APP_RELEASE_REPO): string {
  return `https://github.com/${repo}/releases/download/`;
}

/** One GitHub release, or null if it isn't a usable Android build. */
export function parseRelease(
  raw: GitHubRelease,
  repo = APP_RELEASE_REPO,
): AppRelease | null {
  if (raw.draft === true || raw.prerelease === true) return null;
  const tag = typeof raw.tag_name === "string" ? TAG.exec(raw.tag_name) : null;
  if (!tag) return null;
  const versionCode = Number(tag[1]);
  if (!Number.isSafeInteger(versionCode) || versionCode < 1) return null;

  const assets = Array.isArray(raw.assets) ? raw.assets : [];
  const apk = assets.find(
    (
      a: unknown,
    ): a is { name: string; browser_download_url: string; size?: unknown } =>
      typeof a === "object" &&
      a !== null &&
      (a as { name?: unknown }).name === APK_ASSET_NAME &&
      typeof (a as { browser_download_url?: unknown }).browser_download_url ===
        "string",
  );
  if (
    !apk ||
    !apk.browser_download_url.startsWith(releaseDownloadPrefix(repo))
  ) {
    return null;
  }

  const notes = typeof raw.body === "string" ? raw.body.trim() : "";
  return {
    versionCode,
    versionName:
      typeof raw.name === "string" && raw.name.trim()
        ? raw.name.trim()
        : `Version ${versionCode}`,
    downloadUrl: apk.browser_download_url,
    sizeBytes: typeof apk.size === "number" && apk.size > 0 ? apk.size : null,
    publishedAt: typeof raw.published_at === "string" ? raw.published_at : "",
    notes: notes.length > MAX_NOTES ? `${notes.slice(0, MAX_NOTES)}…` : notes,
  };
}

/** The newest usable Android build in a GitHub releases list. */
export function pickLatestRelease(
  list: unknown,
  repo = APP_RELEASE_REPO,
): AppRelease | null {
  if (!Array.isArray(list)) return null;
  let latest: AppRelease | null = null;
  for (const raw of list) {
    if (typeof raw !== "object" || raw === null) continue;
    const release = parseRelease(raw as GitHubRelease, repo);
    if (release && (!latest || release.versionCode > latest.versionCode)) {
      latest = release;
    }
  }
  return latest;
}

/** True when the release is newer than the installed build. */
export function isUpdateAvailable(
  installedVersionCode: number,
  latest: AppRelease | null,
): latest is AppRelease {
  return latest !== null && latest.versionCode > installedVersionCode;
}
