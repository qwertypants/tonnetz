import { chromium, expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { cp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { installAudioProbe } from "./audio-probe";
import viteConfig from "../vite.config";

const basePath = viteConfig.base;
if (!basePath) throw new Error("The PWA test needs the Vite base path.");

const mimeTypes = new Map([
  [".html", "text/html"],
  [".js", "text/javascript"],
  [".css", "text/css"],
  [".woff2", "font/woff2"],
  [".png", "image/png"],
  [".webmanifest", "application/manifest+json"],
]);

const test = base.extend<{
  site: { origin: string; url: string; publish: (directory: string, corrupt?: boolean) => void };
  installableContext: BrowserContext;
}>({
  site: async ({}, use) => {
    let directory = "dist";
    let corrupt = false;
    const server = createServer(async (request, response) => {
      const { pathname } = new URL(request.url ?? "/", "http://localhost");
      if (!pathname.startsWith(basePath)) {
        response.writeHead(200, { "Content-Type": "text/html" }).end("<title>Outside Tonnetz</title>");
        return;
      }
      const file = pathname.slice(basePath.length) || "index.html";
      const headers = {
        "Content-Type": mimeTypes.get(extname(file)) ?? "text/plain",
        "Cache-Control": "no-store",
      };
      if (corrupt && file === "icons/icon-512.png") {
        response.writeHead(200, headers).end("Incomplete upload");
        return;
      }
      try {
        const bytes = await readFile(join(directory, file));
        response.writeHead(200, headers).end(bytes);
      } catch {
        response.writeHead(404).end();
      }
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("Missing server port");
      const origin = `http://127.0.0.1:${address.port}`;
      await use({
        origin,
        url: origin + basePath,
        publish(nextDirectory, broken = false) {
          directory = nextDirectory;
          corrupt = broken;
        },
      });
    } finally {
      server.close();
      server.closeAllConnections();
    }
  },
  installableContext: async ({}, use, testInfo) => {
    const context = await chromium.launchPersistentContext(testInfo.outputPath("profile"), {
      channel: "chromium",
    });
    try {
      await use(context);
    } finally {
      await context.close();
    }
  },
});

async function waitForWorker(page: Page, scope: string) {
  await expect.poll(() => page.evaluate(async (url) => {
    const registration = await navigator.serviceWorker.getRegistration(url);
    return registration?.active?.state;
  }, scope)).toBe("activated");
}

async function expectSound(page: Page, expected: number[]) {
  await expect.poll(() => page.evaluate((frequencies) => {
    const probe = window.audioProbe.at(-9);
    if (!probe) return false;
    const fundamentals = probe.frequency().slice(-9).filter((_, index) => index % 3 === 0);
    const samples = new Float32Array(probe.analyser.fftSize);
    probe.analyser.getFloatTimeDomainData(samples);
    return fundamentals.length === frequencies.length &&
      fundamentals.every((value, index) => Math.abs(value - frequencies[index]) < 0.001) &&
      samples.some((sample) => Math.abs(sample) > 0.001);
  }, expected)).toBe(true);
}

test("the built app is installable and plays both instruments on first use offline", async ({
  installableContext: context, site,
}) => {
  const page = await context.newPage();
  await page.goto(site.url);
  await waitForWorker(page, site.url);
  const cdp = await context.newCDPSession(page);
  expect((await cdp.send("Page.getInstallabilityErrors")).installabilityErrors).toEqual([]);
  const manifest = await cdp.send("Page.getAppManifest");
  expect(manifest.url).toBe(site.url + "manifest.webmanifest");
  expect(manifest.parsed).toMatchObject({ scope: site.url });
  const { appId } = await cdp.send("Page.getAppId");
  expect(appId).toBe(site.url);
  expect(await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const response = await fetch("manifest.webmanifest");
    const manifest = await response.json();
    const appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    const icons = await Promise.all(
      [appleIcon?.href, ...manifest.icons.map((icon: { src: string }) => icon.src)].map(async (url: string) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }),
    );
    return {
      icons,
      display: manifest.display,
      launch: new URL(manifest.start_url, response.url).href,
      workerScope: registration.scope,
      script: registration.active?.scriptURL,
    };
  })).toEqual({
    icons: [[180, 180], [192, 192], [512, 512], [512, 512]],
    display: "standalone",
    launch: site.url,
    workerScope: site.url,
    script: site.url + "sw.js",
  });

  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  await installAudioProbe(offline);
  const response = await offline.goto(site.url);
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(offline.locator(".tile")).toHaveCount(24);
  const themes = offline.getByRole("button", { name: "Tonnetz themes" });
  await themes.click();
  await offline.getByRole("button", { name: "Forest" }).click();
  expect((await offline.reload())?.fromServiceWorker()).toBe(true);
  await themes.click();
  await expect(offline.getByRole("button", { name: "Forest", pressed: true })).toBeVisible();
  await themes.press("Escape");
  expect(await offline.evaluate(async () => {
    const fonts = await Promise.all([
      document.fonts.load('450 12px "Rethink Sans Variable"'),
      document.fonts.load('750 27px "JetBrains Mono Variable"'),
    ]);
    return fonts.map((faces) => faces.map((face) => face.status));
  })).toEqual([["loaded"], ["loaded"]]);
  await offline.getByRole("button", { name: "C major", exact: true }).click();
  await expectSound(offline, [130.8128, 164.8138, 195.9977]);
  await offline.getByRole("button", { name: "Guitar", exact: true }).click();
  await expectSound(offline, [329.6276, 261.6256, 195.9977]);
  const slider = offline.getByRole("slider", { name: "Instrument focus" });
  await slider.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "High");
  await expectSound(offline, [523.2511, 391.9954, 329.6276]);
  await offline.getByRole("button", { name: "Add C to tray" }).click();
  await offline.getByRole("button", { name: "C major", exact: true }).click();
  await offline.getByRole("button", { name: "Play C from tray" }).click();
  await expectSound(offline, [523.2511, 391.9954, 329.6276]);
});

test("a bad release leaves offline startup working and a repaired update waits for open tabs", async ({
  page, context, site,
}, testInfo) => {
  const newRelease = testInfo.outputPath("next-release");
  await cp("dist", newRelease, { recursive: true });
  const index = join(newRelease, "index.html");
  await writeFile(index, (await readFile(index, "utf8")).replace("<title>", "<title>Updated "));
  await promisify(execFile)(process.execPath, ["scripts/build-offline.mjs", newRelease]);

  const outside = await context.newPage();
  await outside.goto(site.origin);
  await outside.evaluate(() => caches.open("another-app-release").then(() => undefined));
  await page.bringToFront();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(site.url);
  await waitForWorker(page, site.url);
  await page.reload();
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    document.documentElement.dataset.updateState = "";
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        document.documentElement.dataset.updateState = worker.state;
      });
    });
  });

  await context.setOffline(true);
  site.publish(newRelease, true);
  await context.setOffline(false);
  await expect(page.locator("html")).toHaveAttribute("data-update-state", "redundant");
  expect((await outside.evaluate(() => caches.keys())).sort()).toEqual([
    "another-app-release", expect.stringContaining("tonnetz-release:"),
  ]);
  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle("Tonnetz — follow your ear");
  await page.getByRole("button", { name: "Add C to tray" }).click();

  site.publish(newRelease);
  await context.setOffline(false);
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.waiting?.state;
  })).toBe("installed");
  await expect(page).toHaveTitle("Tonnetz — follow your ear");
  await expect(page.getByRole("button", { name: "Play C from tray" })).toBeVisible();
  await page.close();
  await expect.poll(() => outside.evaluate(async (url) => {
    const registration = await navigator.serviceWorker.getRegistration(url);
    return registration?.active?.state === "activated" && !registration.waiting;
  }, site.url)).toBe(true);
  expect((await outside.evaluate(() => caches.keys())).sort()).toEqual([
    "another-app-release", expect.stringContaining("tonnetz-release:"),
  ]);
  await context.setOffline(true);
  const reopened = await context.newPage();
  await reopened.goto(site.url);
  await expect(reopened).toHaveTitle("Updated Tonnetz — follow your ear");
  await expect(reopened.locator(".tray-item")).toHaveCount(0);
});
