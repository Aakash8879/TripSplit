import { describe, expect, it } from "vitest";
import {
  isUpdateAvailable,
  parseRelease,
  pickLatestRelease,
} from "@/lib/app-release";

const REPO = "owner/app";
const asset = (code: number, name = "PutHisab.apk") => ({
  name,
  size: 7340032,
  browser_download_url: `https://github.com/${REPO}/releases/download/android-${code}/${name}`,
});
const release = (code: number, extra: Record<string, unknown> = {}) => ({
  tag_name: `android-${code}`,
  name: `Put Hisab 1.0.${code}`,
  body: "Fixes",
  published_at: "2026-12-21T10:00:00Z",
  assets: [asset(code)],
  ...extra,
});

describe("parseRelease", () => {
  it("reads version, name and the APK link", () => {
    expect(parseRelease(release(12), REPO)).toEqual({
      versionCode: 12,
      versionName: "Put Hisab 1.0.12",
      downloadUrl: `https://github.com/${REPO}/releases/download/android-12/PutHisab.apk`,
      sizeBytes: 7340032,
      publishedAt: "2026-12-21T10:00:00Z",
      notes: "Fixes",
    });
  });

  it("skips drafts, pre-releases and other tags", () => {
    expect(parseRelease(release(3, { draft: true }), REPO)).toBeNull();
    expect(parseRelease(release(3, { prerelease: true }), REPO)).toBeNull();
    expect(parseRelease(release(3, { tag_name: "v1.0.3" }), REPO)).toBeNull();
    expect(
      parseRelease(release(3, { tag_name: "android-0" }), REPO),
    ).toBeNull();
  });

  it("needs a PutHisab.apk asset from this repo", () => {
    expect(
      parseRelease(release(4, { assets: [asset(4, "other.apk")] }), REPO),
    ).toBeNull();
    expect(
      parseRelease(
        release(4, {
          assets: [
            {
              name: "PutHisab.apk",
              browser_download_url: "https://evil.example/PutHisab.apk",
            },
          ],
        }),
        REPO,
      ),
    ).toBeNull();
    expect(parseRelease(release(4, { assets: undefined }), REPO)).toBeNull();
  });

  it("shortens very long notes", () => {
    const parsed = parseRelease(release(5, { body: "x".repeat(900) }), REPO);
    expect(parsed?.notes.length).toBe(501);
  });
});

describe("pickLatestRelease", () => {
  it("picks the highest version code, not the first in the list", () => {
    const list = [release(7), release(9), { tag_name: "web-1" }, release(8)];
    expect(pickLatestRelease(list, REPO)?.versionCode).toBe(9);
  });

  it("returns null for anything that isn't a list", () => {
    expect(pickLatestRelease({ message: "rate limited" }, REPO)).toBeNull();
    expect(pickLatestRelease([], REPO)).toBeNull();
  });
});

describe("isUpdateAvailable", () => {
  const latest = parseRelease(release(10), REPO);
  it("is true only for a newer build", () => {
    expect(isUpdateAvailable(9, latest)).toBe(true);
    expect(isUpdateAvailable(10, latest)).toBe(false);
    expect(isUpdateAvailable(11, latest)).toBe(false);
    expect(isUpdateAvailable(0, null)).toBe(false);
  });
});
