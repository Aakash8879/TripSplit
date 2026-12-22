import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

function findBrowserExecutable() {
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  }
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
  ];
  return candidates.find((p) => fs.existsSync(p));
}

const iconSvg = fs.readFileSync(path.resolve("src/app/icon.svg"), "utf8");

// Transparent adaptive-icon foreground sitting over #046A4A background
const adaptiveForegroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">
  <rect
    x="18"
    y="18"
    width="72"
    height="72"
    rx="15"
    fill="none"
    stroke="#FFFFFF"
    stroke-width="3"
    stroke-opacity="0.95"
  />
  <path d="M36 81V50a18 18 0 0 1 36 0v31z" fill="#FFFFFF" />
  <path d="M36 51.5v-1.5a18 18 0 0 1 36 0v1.5z" fill="#FFC629" />
  <path d="M36 77.5h36V81H36z" fill="#18201C" fill-opacity="0.12" />
  <path
    d="M45.5 56.2h17M45.5 61.4h17M45.5 56.2h5.5a5.1 5.1 0 0 1 0 10.2h-5.5l10.6 7.8"
    fill="none"
    stroke="#18201C"
    stroke-width="3.6"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>
`;

async function renderIcon(page, size, outPath, { round = false, padding = 0 } = {}) {
  const innerSize = size - padding * 2;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`
    <!doctype html>
    <html>
      <body style="margin:0;width:${size}px;height:${size}px;background:#046A4A;display:flex;align-items:center;justify-content:center;${round ? "border-radius:50%;overflow:hidden;" : ""}">
        <div style="width:${innerSize}px;height:${innerSize}px;display:flex;align-items:center;justify-content:center;">
          ${iconSvg.replace("<svg ", `<svg width="${innerSize}" height="${innerSize}" `)}
        </div>
      </body>
    </html>
  `);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await page.screenshot({ path: outPath, omitBackground: round });
}

async function renderForeground(page, size, outPath) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`
    <!doctype html>
    <html>
      <body style="margin:0;width:${size}px;height:${size}px;background:transparent;display:flex;align-items:center;justify-content:center;">
        ${adaptiveForegroundSvg.replace("<svg ", `<svg width="${size}" height="${size}" `)}
      </body>
    </html>
  `);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await page.screenshot({ path: outPath, omitBackground: true });
}

async function renderSplash(page, width, height, outPath) {
  const minDim = Math.min(width, height);
  const logoSize = Math.round(minDim * 0.23);
  const roadHeight = Math.max(48, Math.round(height * 0.1));
  await page.setViewportSize({ width, height });
  await page.setContent(`
    <!doctype html>
    <html>
      <body style="margin:0;width:${width}px;height:${height}px;background:linear-gradient(180deg,#046A4A 0%,#03533A 68%,#1E2A25 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:${Math.round(logoSize * 0.22)}px;margin-bottom:${Math.round(roadHeight * 0.5)}px;">
          <div style="border-radius:${Math.round(logoSize * 0.22)}px;box-shadow:0 16px 40px rgba(0,0,0,0.28);">
            ${iconSvg.replace("<svg ", `<svg width="${logoSize}" height="${logoSize}" `)}
          </div>
          <div style="color:#FFFFFF;font-weight:900;font-size:${Math.round(logoSize * 0.27)}px;letter-spacing:-0.025em;">Put Hisab</div>
        </div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:${roadHeight}px;background:#222926;display:flex;align-items:center;">
          <div style="width:100%;height:${Math.max(4, Math.round(roadHeight * 0.08))}px;background:repeating-linear-gradient(to right,rgba(255,255,255,0.8) 0 24px,transparent 24px 46px);"></div>
        </div>
      </body>
    </html>
  `);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await page.screenshot({ path: outPath });
}

async function main() {
  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    throw new Error("No Chrome/Edge executable found to render PNG icons.");
  }

  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await browser.newPage();

    // 1. Web PWA icons
    await renderIcon(page, 192, path.resolve("public/icons/icon-192.png"));
    await renderIcon(page, 512, path.resolve("public/icons/icon-512.png"));
    await renderIcon(page, 512, path.resolve("public/icons/icon-512-maskable.png"), {
      padding: 48,
    });

    // 2. Android mipmap launcher icons
    const mipmaps = [
      { dir: "mipmap-mdpi", size: 48, fg: 108 },
      { dir: "mipmap-hdpi", size: 72, fg: 162 },
      { dir: "mipmap-xhdpi", size: 96, fg: 216 },
      { dir: "mipmap-xxhdpi", size: 144, fg: 324 },
      { dir: "mipmap-xxxhdpi", size: 192, fg: 432 },
    ];

    for (const m of mipmaps) {
      const base = path.resolve("android/app/src/main/res", m.dir);
      await renderIcon(page, m.size, path.join(base, "ic_launcher.png"));
      await renderIcon(page, m.size, path.join(base, "ic_launcher_round.png"), {
        round: true,
      });
      await renderForeground(page, m.fg, path.join(base, "ic_launcher_foreground.png"));
    }

    // 3. Android splash screens
    const splashes = [
      { dir: "drawable", w: 480, h: 320 },
      { dir: "drawable-port-mdpi", w: 320, h: 480 },
      { dir: "drawable-port-hdpi", w: 480, h: 800 },
      { dir: "drawable-port-xhdpi", w: 720, h: 1280 },
      { dir: "drawable-port-xxhdpi", w: 960, h: 1600 },
      { dir: "drawable-port-xxxhdpi", w: 1280, h: 1920 },
      { dir: "drawable-land-mdpi", w: 480, h: 320 },
      { dir: "drawable-land-hdpi", w: 800, h: 480 },
      { dir: "drawable-land-xhdpi", w: 1280, h: 720 },
      { dir: "drawable-land-xxhdpi", w: 1600, h: 960 },
      { dir: "drawable-land-xxxhdpi", w: 1920, h: 1280 },
    ];
    for (const s of splashes) {
      await renderSplash(
        page,
        s.w,
        s.h,
        path.resolve("android/app/src/main/res", s.dir, "splash.png")
      );
    }

    console.log("Generated Option A Highway Sign + Milestone PWA and Android assets!");
  } finally {
    await browser.close();
  }
}

void main();
