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

async function renderIcon(page, size, outPath, { round = false, padding = 0 } = {}) {
  const innerSize = size - padding * 2;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`
    <!doctype html>
    <html>
      <body style="margin:0;width:${size}px;height:${size}px;background:#222926;display:flex;align-items:center;justify-content:center;${round ? "border-radius:50%;overflow:hidden;" : ""}">
        <div style="width:${innerSize}px;height:${innerSize}px;display:flex;align-items:center;justify-content:center;">
          ${iconSvg.replace("<svg ", `<svg width="${innerSize}" height="${innerSize}" `)}
        </div>
      </body>
    </html>
  `);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await page.screenshot({ path: outPath, omitBackground: round });
}

async function renderSplash(page, width, height, outPath) {
  const logoSize = Math.round(Math.min(width, height) * 0.24);
  await page.setViewportSize({ width, height });
  await page.setContent(`
    <!doctype html>
    <html>
      <body style="margin:0;width:${width}px;height:${height}px;background:#222926;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(logoSize * 0.25)}px;font-family:system-ui,-apple-system,sans-serif;">
        ${iconSvg.replace("<svg ", `<svg width="${logoSize}" height="${logoSize}" `)}
        <div style="color:#f9f7f2;font-weight:900;font-size:${Math.round(logoSize * 0.28)}px;letter-spacing:-0.02em;">Put Hisab</div>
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
      padding: 56,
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
      await renderIcon(page, m.fg, path.join(base, "ic_launcher_foreground.png"), {
        padding: Math.round(m.fg * 0.18),
      });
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

    console.log("Generated PWA and Android icons + splash screens!");
  } finally {
    await browser.close();
  }
}

void main();
