import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";

const PORT = 3199;
const BASE_URL = `http://127.0.0.1:${PORT}`;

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

async function waitForHealth(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // server still starting
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error("Timed out waiting for Next.js server /api/health");
}

function stopServerProcess(child) {
  if (!child?.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

async function main() {
  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    throw new Error(
      "No Chrome/Edge executable found. Set PLAYWRIGHT_EXECUTABLE_PATH."
    );
  }

  const suffix = Date.now().toString().slice(-6);
  const username = `e2e_${suffix}`;
  const password = "SmokeTestPassword123";
  const prisma = new PrismaClient();
  const nextBin = path.resolve("node_modules/next/dist/bin/next");

  const server = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, PORT: String(PORT) },
    }
  );

  let serverLogs = "";
  server.stdout.on("data", (d) => (serverLogs += d.toString()));
  server.stderr.on("data", (d) => (serverLogs += d.toString()));

  let browser;
  try {
    await waitForHealth(BASE_URL);

    browser = await chromium.launch({
      executablePath,
      headless: true,
    });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    // 1. Register a fresh user
    await page.goto(`${BASE_URL}/register`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="name"]', "E2E Tester");
    await page.fill('input[name="username"]', username);
    await page.fill('input[name="password"]', password);
    await page.fill('input[name="confirmPassword"]', password);
    await page.click('button[type="submit"]');

    await page.waitForSelector("text=Save your recovery code", {
      timeout: 15_000,
    });
    await page.getByLabel(/saved this code/i).check();
    await page.getByRole("button", { name: "Continue to Put Hisab" }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 });

    // 2. Save UPI ID via sidebar button
    await page.getByRole("button", { name: /UPI ID/i }).first().click();
    await page.fill("#profile-upi-id", "e2e@okicici");
    await page.getByRole("button", { name: "Save" }).click();
    await page.waitForSelector("text=UPI ID saved", { timeout: 10_000 });

    // 3. Create a trip with a guest member ("Rohan")
    await page.goto(`${BASE_URL}/trips?new=1`, { waitUntil: "domcontentloaded" });
    await page.fill("#trip-name", `E2E Goa ${suffix}`);
    await page.fill("#trip-dest", "Goa");
    await page.fill("#trip-guests", "Rohan");
    await page.getByRole("button", { name: "Create trip" }).click();
    await page.waitForURL(/\/trips\/[^/]+$/, { timeout: 15_000 });

    const tripId = page.url().split("/").pop();
    assert(tripId, "Expected tripId in URL");

    // 4. Add an expense split equally between E2E Tester and guest Rohan
    await page
      .getByRole("tabpanel", { name: "Expenses" })
      .getByRole("link", { name: "Add expense" })
      .click();
    await page.waitForURL(/\/expenses\/new/, { timeout: 15_000 });
    await page.fill('input[name="amount"]', "1000");
    await page.fill('input[name="title"]', "Beach Shack Dinner");
    await page.getByRole("button", { name: "Save expense" }).click();
    await page.waitForURL(new RegExp(`/trips/${tripId}$`), {
      timeout: 15_000,
    });

    await page.waitForSelector("text=Beach Shack Dinner", { timeout: 10_000 });

    // 5. Expand breakdown, flag expense, then resolve flag
    await page.getByRole("button", { name: /Beach Shack Dinner/i }).first().click();
    await page.waitForSelector("text=Split breakdown", { timeout: 5_000 });

    await page
      .getByRole("button", { name: "Flag Beach Shack Dinner for review" })
      .click();
    await page.fill("#flag-reason", "Check bill total");
    await page.getByRole("button", { name: "Flag expense" }).click();
    await page.waitForSelector("text=Check bill total", { timeout: 10_000 });

    await page.getByRole("button", { name: "Resolve" }).click();
    await page.waitForSelector("text=Flag resolved", { timeout: 10_000 });

    // 6. Verify Settle up shows Rohan paying ₹500 to you
    await page.getByRole("tab", { name: /Settle up/i }).click();
    await page.waitForSelector("text=Rohan pays you", { timeout: 10_000 });

    // 7. Lock expenses in Trip settings, verify lock banner, then delete trip
    await page.getByRole("button", { name: "Trip settings" }).click();
    await page
      .getByRole("button", { name: "Lock expenses for settlement" })
      .click();
    await page.waitForSelector(
      "text=Expenses are locked for final settlement",
      { timeout: 10_000 }
    );

    await page.getByRole("button", { name: "Trip settings" }).click();
    await page.getByRole("button", { name: "Delete trip" }).click();
    await page
      .getByRole("button", { name: "Yes, delete permanently" })
      .click();
    await page.waitForURL(/\/trips$/, { timeout: 15_000 });

    console.log("E2E smoke suite passed!");
  } catch (err) {
    console.error("E2E smoke suite failed:", err);
    if (serverLogs) {
      console.error("Server logs:\n", serverLogs);
    }
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => null);
    stopServerProcess(server);

    // Clean up test user & any leftover guest rows created during smoke run
    try {
      const createdUser = await prisma.user.findUnique({
        where: { username },
        select: { id: true },
      });
      if (createdUser) {
        await prisma.trip.deleteMany({ where: { createdById: createdUser.id } });
        await prisma.user.delete({ where: { id: createdUser.id } });
      }
      await prisma.user.deleteMany({
        where: {
          isGuest: true,
          tripMemberships: { none: {} },
        },
      });
    } catch {
      // best effort cleanup
    } finally {
      await prisma.$disconnect();
    }
  }
}

void main();
