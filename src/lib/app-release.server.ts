import { cacheLife } from "next/cache";
import {
  APP_RELEASE_REPO,
  pickLatestRelease,
  type AppRelease,
} from "@/lib/app-release";

/** Newest Android build from GitHub Releases, cached so GitHub is asked rarely. */
export async function getLatestAppRelease(): Promise<AppRelease | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "put-hisab-update-check",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  // Optional: raises GitHub's limit from 60 to 5,000 requests an hour
  if (process.env.GITHUB_RELEASES_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_RELEASES_TOKEN}`;
  }

  try {
    // APP_RELEASES_API_URL: optional mirror of the GitHub releases list (also used by tests)
    const url =
      process.env.APP_RELEASES_API_URL?.trim() ||
      `https://api.github.com/repos/${APP_RELEASE_REPO}/releases?per_page=20`;
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return pickLatestRelease(await res.json());
  } catch {
    return null;
  }
}
