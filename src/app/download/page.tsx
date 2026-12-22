import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Download, ShieldCheck, Smartphone } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { ShareAppLink } from "@/components/download/share-app-link";
import { InstallAppButton } from "@/components/download/install-app-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Signboard } from "@/components/ui/signboard";
import type { AppRelease } from "@/lib/app-release";
import { getLatestAppRelease } from "@/lib/app-release.server";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Get the app · Put Hisab",
  description:
    "Download Put Hisab for Android, or add it to your iPhone home screen.",
};

const ANDROID_STEPS = [
  {
    title: "Download",
    body: "Tap Download APK. If Chrome says the file might be harmful, tap Download anyway. It's the official app from Put Hisab's own releases.",
  },
  {
    title: "Open the file",
    body: "Tap the finished download in your notifications, or open it from the Downloads folder.",
  },
  {
    title: "Allow the install",
    body: "If Android asks, tap Settings, turn on Allow from this source, then go back.",
  },
  {
    title: "Install and sign in",
    body: "Tap Install, open Put Hisab and sign in with your username. Your trips are all there.",
  },
];

/** The public address, for the QR code. Vercel knows it even if the env var is unset. */
function siteUrl(): string {
  const configured = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return configured.includes("localhost") && vercel
    ? `https://${vercel}`
    : configured;
}

function formatSize(bytes: number | null): string | null {
  return bytes ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : null;
}

function formatDate(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }).format(date);
}

export default async function DownloadPage() {
  const release = await getLatestAppRelease();
  const pageUrl = `${siteUrl()}/download`;
  const qrSvg = await QRCode.toString(pageUrl, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#222926", light: "#ffffff" },
  });

  return (
    <div className="min-h-dvh">
      <header className="bg-road pt-[env(safe-area-inset-top)] text-road-foreground">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
          >
            <BrandMark />
          </Link>
          <Link
            href="/dashboard"
            className="flex h-11 items-center rounded-lg px-3 text-sm font-bold text-white/90 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
          >
            Open Put Hisab
          </Link>
        </div>
      </header>

      <main
        id="content"
        className="mx-auto max-w-5xl space-y-7 px-4 py-7 sm:px-6 lg:py-10"
      >
        <Hero release={release} />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card id="install-steps">
            <CardHeader>
              <CardTitle>
                <span className="inline-flex items-center gap-2">
                  <Smartphone
                    className="h-5 w-5 text-sign"
                    aria-hidden="true"
                  />
                  Install on Android
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {release ? (
                <ol className="space-y-5">
                  {ANDROID_STEPS.map((step, i) => (
                    <li key={step.title} className="flex gap-4">
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-base font-black text-primary-foreground"
                      >
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="font-bold">{step.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {step.body}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <BrowserInstallSteps />
              )}
              <p className="mt-6 flex gap-2.5 rounded-xl bg-muted/60 p-3.5 text-sm">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-sign"
                  aria-hidden="true"
                />
                <span>
                  After this, you don&apos;t need to come back here. When a new
                  version is out, the app tells you and installs it in one tap.
                </span>
              </p>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card id="install-steps">
              <CardHeader>
                <CardTitle>On a computer?</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Point your phone&apos;s camera at this code to open this page
                  there.
                </p>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- generated inline SVG */}
                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}`}
                  alt={`QR code for ${pageUrl}`}
                  width={192}
                  height={192}
                  className="h-48 w-48 rounded-xl border border-border bg-white p-2"
                />
                <p className="break-all text-center text-sm font-semibold">
                  {pageUrl}
                </p>
                <ShareAppLink url={pageUrl} className="w-full" />
              </CardContent>
            </Card>

            <Card id="install-steps">
              <CardHeader>
                <CardTitle>On iPhone</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                  <li>Open this site in Safari.</li>
                  <li>Tap the Share button at the bottom.</li>
                  <li>
                    Tap <strong>Add to Home Screen</strong>, then Add.
                  </li>
                </ol>
                <p className="mt-3 text-sm text-muted-foreground">
                  It opens full screen like an app and always has the newest
                  version.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

function Hero({ release }: { release: AppRelease | null }) {
  const details = release
    ? [
        release.versionName,
        formatSize(release.sizeBytes),
        formatDate(release.publishedAt),
      ].filter(Boolean)
    : [];

  return (
    <Signboard>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0 max-w-xl">
          <h1 className="text-4xl font-black leading-tight tracking-tight sm:text-5xl">
            Put Hisab for Android
          </h1>
          <p className="mt-2 text-lg text-white/90">
            Split trip bills with friends, settle up by UPI, and get a ping when
            someone adds an expense.
          </p>
          {details.length > 0 && (
            <p className="mt-3 text-sm font-semibold text-white/85">
              {details.join(" · ")}
            </p>
          )}
        </div>
        {release ? (
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Button
              asChild
              size="lg"
              className="h-14 w-full px-7 text-lg sm:w-auto"
            >
              <a href={release.downloadUrl}>
                <Download className="h-6 w-6" aria-hidden="true" />
                Download APK
              </a>
            </Button>
            <InstallAppButton className="h-14 w-full px-6 text-base sm:w-auto" />
          </div>
        ) : (
          <div className="flex w-full flex-col gap-2.5 sm:w-auto">
            <InstallAppButton
              label="Install mobile app"
              className="h-14 w-full px-7 text-lg sm:w-auto"
            />
            <Button
              asChild
              size="lg"
              className="h-12 w-full px-6 text-base sm:w-auto"
            >
              <a href="#install-steps">
                <Download className="h-5 w-5" aria-hidden="true" />
                See install steps
              </a>
            </Button>
          </div>
        )}
      </div>
    </Signboard>
  );
}

function BrowserInstallSteps() {
  return (
    <ol className="list-decimal space-y-1.5 pl-5 text-sm">
      <li>Open this site in Chrome on your Android phone.</li>
      <li>
        Tap the menu <span aria-label="three dots">⋮</span> at the top right.
      </li>
      <li>
        Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
      </li>
    </ol>
  );
}
