import { test, expect, type Page } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { installAudioProbe } from "./audio-probe";

async function openExplorer(page: Page) {
  await page.goto("./", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".app")).toHaveCSS("position", "relative");
  await page.evaluate(() => document.fonts.ready);
}

function contrastRatio(a: string, b: string) {
  const luminance = (color: string) => {
    const channels = color.match(/[\d.]+/g)?.slice(0, 3).map(Number);
    if (!channels || channels.length !== 3) throw new Error(`Cannot measure color ${color}`);
    const [r, g, blue] = channels.map((value) => {
      const linear = value / 255;
      return linear <= 0.04045 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  };
  const first = luminance(a), second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

test("light and dark palettes keep text, controls, and selected notes high contrast", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await openExplorer(page);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", scheme === "dark" ? "#090706" : "#fff7ef");
    await page.getByRole("button", { name: "Add C to tray" }).click();
    await page.getByRole("button", { name: "A minor", exact: true }).click();
    await page.getByRole("button", { name: "Add Am to tray" }).click();
    await page.getByRole("button", { name: "G♯ minor", exact: true }).click();
    await page.getByRole("button", { name: /^Add .+ to tray$/ }).click();
    const pairs = await page.evaluate((scheme) => {
      const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
      return [
        ["body", style("body").color, style("body").backgroundColor, 4.5],
        ["section label", style(".section-label").color, style(".explorer").backgroundColor, 4.5],
        ["chord heading", style(".selected-name h2").color, style("body").backgroundColor, 4.5],
        ["selected tile text", style(".tile.selected text").fill, style(".tile.selected polygon").fill, 4.5],
        ["unselected tile text", style(".tile:not(.selected) text").fill, style(".tile:not(.selected) polygon").fill, 4.5],
        ["lattice note", style(".lattice-note text").fill, style(".lattice-note .note-disc").fill, 4.5],
        ["major card", style(".tray-item.major b").color, style(".tray-item.major").backgroundColor, 4.5],
        ["minor card", style(".tray-item.minor b").color, style(".tray-item.minor").backgroundColor, 4.5],
        ["disabled action", style(".play-together").color, style(".play-together").backgroundColor, 4.5],
        ["drag handle", style(".reorder-handle").color, style(".reorder-handle").backgroundColor, 4.5],
        ["tray border", style(".tray-item").borderTopColor, style(".tray").backgroundColor, 3],
        ["piano note", scheme === "dark" ? style(".piano .white-key.lit").stroke : style(".piano .white-key.lit").fill, style(".piano .white-key:not(.lit)").fill, 3],
        ["piano note label", style(".piano text").fill, style(".piano .white-key.lit").fill, 4.5],
        ["saved piano note", scheme === "dark" ? style(".tray-item.minor .tray-piano rect.marked").stroke : style(".tray-item.minor .tray-piano rect.marked").fill, style(".tray-item.minor .tray-piano rect:not(.marked):not(.black-key)").fill, 3],
        ["saved black key ring", style(".tray-item.minor:last-child .tray-piano .black-key.marked").stroke, style(".tray-item.minor:last-child .tray-piano .black-key:not(.marked)").fill, 3],
        ["saved octave label", style(".tray-piano .octave-label").fill, style(".tray-piano .octave-badge").fill, 4.5],
      ] as [string, string, string, number][];
    }, scheme);
    for (const [label, foreground, background, minimum] of pairs)
      expect(contrastRatio(foreground, background), `${scheme} ${label}`).toBeGreaterThanOrEqual(minimum);
    await page.locator(".tile.selected").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    const focus = await page.locator(".tile.selected").evaluate((element) => {
      const polygon = element.querySelector("polygon")!;
      return [getComputedStyle(polygon).stroke, getComputedStyle(polygon).fill];
    });
    expect(contrastRatio(focus[0], focus[1]), `${scheme} selected tile focus`).toBeGreaterThanOrEqual(3);
    await page.getByRole("button", { name: "Guitar", exact: true }).click();
    await page.getByRole("slider", { name: "Instrument focus" }).focus();
    await page.keyboard.press("ArrowRight");
    const guitar = await page.evaluate(() => {
      const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
      return [
        ["saved guitar notes", style(".tray-item.minor .tray-guitar circle").fill, style(".tray-item.minor").backgroundColor, 3],
        ["saved fret label", style(".tray-guitar text").fill, style(".tray-item.minor").backgroundColor, 4.5],
        ["guitar fret number", style(".guitar .fret-number").fill, style("body").backgroundColor, 4.5],
        ["guitar played note label", style(".guitar .voicing-note .fret-note").fill, style(".guitar .voicing-note .chord-note").fill, 4.5],
      ] as [string, string, string, number][];
    });
    for (const [label, foreground, background, minimum] of guitar)
      expect(contrastRatio(foreground, background), `${scheme} ${label}`).toBeGreaterThanOrEqual(minimum);
  }
});

test("forced colors preserve selected chord and note markings", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await openExplorer(page);
  await page.getByRole("button", { name: "Tonnetz themes" }).click();
  await page.getByRole("button", { name: "Ocean" }).click();
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  const colors = await page.evaluate(() => {
    const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
    return {
      selected: style(".tile.selected polygon").fill,
      unselected: style(".tile:not(.selected) polygon").fill,
      cardNote: style(".tray-item .tray-piano rect.marked").fill,
      cardKey: style(".tray-item .tray-piano rect:not(.marked):not(.black-key)").fill,
      latticeNote: style(".lattice-note[data-tone] .note-disc").fill,
      otherLatticeNote: style(".lattice-note:not([data-tone]) .note-disc").fill,
      label: style(".tile.selected text").fill,
    };
  });
  expect(colors.selected).not.toBe(colors.unselected);
  expect(colors.cardNote).toBe(colors.selected);
  expect(colors.cardNote).not.toBe(colors.cardKey);
  expect(colors.latticeNote).toBe(colors.selected);
  expect(colors.latticeNote).not.toBe(colors.otherLatticeNote);
  expect(colors.label).not.toBe(colors.selected);
  const forcedBackground = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", forcedBackground);
  await page.getByRole("button", { name: "Guitar", exact: true }).click();
  await expect(page.locator(".tray-guitar circle[data-note-midi]")).toHaveCount(3);
  const guitarFill = await page.locator(".tray-guitar circle").first().evaluate((element) => getComputedStyle(element).fill);
  expect(guitarFill).toBe(colors.selected);
});

test("the title opens five triad palettes and remembers the choice without playing audio", async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 320, height: 658 });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await installAudioProbe(page);
  await openExplorer(page);
  const title = page.getByRole("button", { name: "Tonnetz themes" });
  const panel = page.getByRole("group", { name: "Color theme" });
  await expect(title).toHaveAttribute("aria-expanded", "false");
  if (isMobile) await title.tap();
  else await title.press("Enter");
  await expect(panel.getByRole("button")).toHaveCount(5);
  const bounds = await panel.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  await expect(panel.getByRole("button", { name: "Ember", pressed: true })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: "Ember" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(title).toBeFocused();
  await title.click();
  await page.locator("main").click({ position: { x: 1, y: 1 } });
  await expect(panel).toBeHidden();

  await page.getByRole("button", { name: "Add C to tray" }).click();
  await page.getByRole("button", { name: "A minor", exact: true }).press("Enter");
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  await slider.press("ArrowRight");
  const selectedPosition = await slider.inputValue();
  const audioCount = await page.evaluate(() => window.audioProbe.length);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const name of ["Ember", "Ocean", "Forest", "Orchid", "Dusk"]) {
      await title.click();
      const option = panel.getByRole("button", { name });
      const swatches = await option.locator(".theme-swatches span").evaluateAll((elements) =>
        elements.map((el) => getComputedStyle(el).backgroundColor));
      expect(new Set(swatches).size).toBe(3);
      if (isMobile) await option.tap();
      else await option.press("Space");
      await expect(panel).toBeHidden();
      await expect(title).toBeFocused();
      await expect(page.locator(".brand-mark")).toHaveCSS("color", swatches[0]);
      const roles = ["root", "third", "fifth"];
      const assignments = await page.evaluate(() => {
        const selected = document.querySelector(".tile.selected polygon")!;
        const groups = Array.from(document.querySelectorAll("[data-tone]")).map((element) => {
          const marker = element.querySelector("b, .note-disc, .lit, .root-note, .chord-note") ?? element;
          const label = element.querySelector("text");
          const color = getComputedStyle(marker)[marker instanceof SVGElement ? "fill" : "color"];
          return { role: element.getAttribute("data-tone"), color, label: label ? getComputedStyle(label).fill : null };
        });
        return { triangle: getComputedStyle(selected).fill, groups };
      });
      expect(assignments.triangle).toBe(swatches[1]);
      for (const { role, color, label } of assignments.groups) {
        expect(color).toBe(swatches[roles.indexOf(role!)]);
        if (label) expect(contrastRatio(label, color)).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
  await expect(page.locator(".lattice-note[data-tone]")).toHaveCount(3);
  await expect(page.locator('.lattice-note[data-tone="root"]')).toHaveAccessibleName("Play A3 note");
  await expect(page.locator('.piano [data-tone="third"]')).toHaveAttribute("data-note-midi", "60");
  await expect(page.locator('.tray-piano [data-tone="third"]')).toHaveAttribute("data-note-midi", "52");
  await expect(slider).toHaveValue(selectedPosition);
  expect(await page.evaluate(() => window.audioProbe.length)).toBe(audioCount);
  await page.getByRole("button", { name: "Guitar", exact: true }).click();
  await expect(page.locator('.tray-guitar [data-tone="fifth"]')).toHaveCSS("fill", "rgb(135, 214, 204)");
  await page.reload();
  await title.click();
  await expect(panel.getByRole("button", { name: "Dusk", pressed: true })).toBeVisible();
});

test("invalid or unavailable theme storage falls back to Ember", async ({ page }) => {
  await page.addInitScript(() => {
    if (location.hash === "#blocked-storage") {
      Object.defineProperty(window, "localStorage", { get() { throw new Error("Storage blocked"); } });
    } else {
      window.localStorage.setItem("tonnetz.theme", "unknown");
    }
  });
  await openExplorer(page);
  const title = page.getByRole("button", { name: "Tonnetz themes" });
  await title.click();
  await expect(page.getByRole("button", { name: "Ember", pressed: true })).toBeVisible();
  await page.evaluate(() => { location.hash = "blocked-storage"; });
  await page.reload();
  await title.click();
  await expect(page.getByRole("button", { name: "Ember", pressed: true })).toBeVisible();
  await page.getByRole("button", { name: "Ocean" }).click();
  await title.click();
  await expect(page.getByRole("button", { name: "Ocean", pressed: true })).toBeVisible();
});

test("Duo portrait uses the safe width and keeps the explorer in view", async ({ page }) => {
  await page.setViewportSize({ width: 469, height: 684 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openExplorer(page);
  const insets = { left: 8, right: 85, bottom: 12 };
  await page.addStyleTag({
    content: `:root { --safe-left: ${insets.left}px; --safe-right: ${insets.right}px; --safe-bottom: ${insets.bottom}px; }`,
  });

  const layout = () => page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().toJSON();
    return {
      header: box("header"),
      map: box(".tonnetz"),
      piano: box(".piano"),
      tray: box(".tray"),
      footer: box("footer"),
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    };
  });

  const outer = await layout();
  expect(outer.header.left).toBeGreaterThanOrEqual(insets.left);
  expect(outer.header.right).toBeLessThanOrEqual(469 - insets.right);
  expect(outer.map.width).toBeGreaterThanOrEqual(300);
  expect(outer.piano.top).toBeGreaterThan(outer.map.bottom);
  expect(outer.tray.bottom).toBeLessThan(outer.footer.bottom);
  expect(outer.footer.bottom).toBeLessThanOrEqual(684 - insets.bottom);
  expect([outer.width, outer.height]).toEqual([469, 684]);

  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  await page.setViewportSize({ width: 664, height: 780 });

  const inner = await layout();
  expect(inner.piano.top).toBeGreaterThan(inner.map.bottom);
  expect(inner.piano.width).toBeGreaterThan(outer.piano.width);
  expect(inner.tray.right).toBeLessThanOrEqual(664 - insets.right);
  expect(inner.footer.bottom).toBeLessThanOrEqual(Math.max(inner.height, 780) - insets.bottom);
  expect(inner.width).toBe(664);
  await expect(page.getByRole("button", { name: "A minor", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Play Am from tray" })).toBeVisible();
});

for (const [width, height, safeBottom = 0, safeTop = 0] of [
  [360, 640],
  [360, 780],
  [390, 680],
  [390, 844],
  [414, 896],
  [480, 640],
  [600, 640],
  [674, 958, 0, 84],
  [768, 1024],
  [849, 574],
  [932, 574],
  [768, 600],
  [1024, 660],
  [1180, 720],
  [1440, 900],
  [1440, 1000],
  [1024, 1024],
  [932, 1000],
  [1440, 501],
  [667, 375],
  [844, 390],
  [667, 375, 34],
]) {
  test(`adaptive layout contains the complete explorer at ${width}x${height}${safeTop || safeBottom ? ` with ${safeTop}px top and ${safeBottom}px bottom insets` : ""}`, async ({
    page,
  }, testInfo) => {
    test.skip(width <= 600 && testInfo.project.name !== "mobile", "Run phone geometry once with touch emulation");
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openExplorer(page);
    if (safeTop || safeBottom) {
      await page.addStyleTag({
        content: `:root { --safe-top: ${safeTop}px; --safe-bottom: ${safeBottom}px; }`,
      });
    }
    await page.evaluate(async () => {
      await Promise.all([
        document.fonts.load('450 12px "Rethink Sans Variable"'),
        document.fonts.load('750 27px "JetBrains Mono Variable"'),
      ]);
      await document.fonts.ready;
    });
    if (height >= width) {
      const map = await page.locator(".explorer").boundingBox();
      const instruments = await page.locator(".instruments").boundingBox();
      if (!map || !instruments) throw new Error("Missing portrait layout panels");
      expect(instruments.y).toBeGreaterThanOrEqual(map.y + map.height - 1);
    }
    const failures: string[] = [];
    const measurements = [];
    const slider = page.getByRole("slider", { name: "Instrument focus" });

    // Dispatch setup actions without Playwright scrolling an offscreen control into view.
    // Pointer, touch and keyboard behavior have separate interaction coverage below.
    for (const trayCount of [0, 1, 12]) {
      if (trayCount > 0) {
        for (let index = 0; index < trayCount - (trayCount === 12 ? 1 : 0); index++)
          await page.getByRole("button", { name: /^Add .+ to tray$/ }).dispatchEvent("click");
      }
      for (const chord of ["C major", "A minor", "G♯ minor"]) {
        await page.getByRole("button", { name: chord, exact: true }).dispatchEvent("click");
        for (let position = 0; position <= 3; position++) {
          await slider.evaluate((element) => element.focus({ preventScroll: true }));
          await page.keyboard.press("Home");
          for (let step = 0; step < position; step++) await page.keyboard.press("ArrowUp");
          await expect(slider).toHaveValue(String(position));
          await expect(page.locator(".tray-item")).toHaveCount(trayCount);
          const geometry = await page.evaluate((position) => {
            const selectors = [
              "header", ".tonnetz", ".chord-heading", ".playback-instrument",
              ".compact-focus-detail", ".piano", ".guitar", ".focus-caption", ".tray", "footer",
            ];
            const boxes = selectors.flatMap((selector) =>
              [...document.querySelectorAll(selector)].flatMap((element, index) => {
                const rect = element.getBoundingClientRect();
                if (!rect.width || !rect.height || getComputedStyle(element).visibility === "hidden") return [];
                return [{ name: `${selector}[${index}]`, x: rect.x, y: rect.y, width: rect.width, height: rect.height }];
              }),
            );
            const issues: string[] = [];
            for (const [selector, expected] of [
              ["header", 1], [".tonnetz", 1], [".tile", 24], [".chord-heading", 1],
              [".playback-instrument", 1], [".piano", 1], [".guitar", 1],
              [".tray", 1],
              [".selected-name", 1], [".tone-list", 1], [".add-button", 1],
              [".playback-instrument button", 2], [".instrument-controls .position-control input", 1], [".help summary", 1],
              [".clear", document.querySelectorAll(".tray-item").length ? 1 : 0],
              [".play-together", document.querySelectorAll(".tray-item").length ? 1 : 0],
              [".tray-item button", document.querySelectorAll(".tray-item").length * 4],
            ] satisfies [string, number][]) {
              const elements = [...document.querySelectorAll(selector)];
              if (elements.length !== expected) issues.push(`${selector}: expected ${expected} elements, found ${elements.length}`);
              for (const element of elements) {
                const rect = element.getBoundingClientRect();
                const style = getComputedStyle(element);
                if (!rect.width || !rect.height || style.visibility === "hidden" || Number(style.opacity) === 0)
                  issues.push(`${selector} is not rendered`);
              }
            }
            const root = document.documentElement;
            const documentWidth = Math.max(root.scrollWidth, document.body.scrollWidth);
            const documentHeight = Math.max(root.scrollHeight, document.body.scrollHeight);
            if (scrollX !== 0) issues.push(`setup scrolled horizontally to ${scrollX}`);
            if (documentWidth > innerWidth + 1)
              issues.push(`document ${documentWidth}px wide exceeds viewport ${innerWidth}px`);
            for (const box of boxes) {
              if (box.x < -1 || box.x + box.width > innerWidth + 1)
                issues.push(`${box.name} outside horizontal viewport: ${JSON.stringify(box)}`);
            }
            for (const selector of [".help summary", ".add-button", ".playback-instrument button", ".clear", ".play-together", ".tray-item button"]) {
              for (const element of document.querySelectorAll(selector)) {
                const rect = element.getBoundingClientRect();
                if (rect.width < 43.5 || rect.height < 43.5)
                  issues.push(`${element.getAttribute("aria-label") ?? element.textContent?.trim()}: hit area ${rect.width.toFixed(1)}×${rect.height.toFixed(1)} below 44×44`);
              }
            }
            const positionControl = document.querySelector(".instrument-controls .position-control input")?.getBoundingClientRect();
            if (!positionControl || positionControl.width < 43.5 || positionControl.height < 43.5)
              issues.push("position slider hit area below 44×44");
            const piano = document.querySelector(".piano")?.getBoundingClientRect();
            const guitar = document.querySelector(".guitar")?.getBoundingClientRect();
            if (!piano || !guitar) {
              issues.push("missing instrument diagrams");
            } else if (position === 0) {
              if (piano.bottom > guitar.top || Math.abs(piano.left - guitar.left) > 1)
                issues.push("instruments are not stacked in All");
            } else if (piano.right > guitar.left || Math.abs(piano.y - guitar.y) > 1) {
              issues.push("instruments are not side by side");
            }
            for (let index = 0; index < boxes.length; index++) {
              const a = boxes[index];
              for (const b of boxes.slice(index + 1)) {
                const overlapWidth = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
                const overlapHeight = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
                if (overlapWidth > 1 && overlapHeight > 1)
                  issues.push(`${a.name} overlaps ${b.name} by ${overlapWidth.toFixed(1)}×${overlapHeight.toFixed(1)}`);
              }
            }
            const headingControls = [...document.querySelectorAll(".selected-name, .tone-list, .add-button")].map((element) => ({
              name: element.className,
              rect: element.getBoundingClientRect(),
            }));
            for (let index = 0; index < headingControls.length; index++) {
              const a = headingControls[index];
              for (const b of headingControls.slice(index + 1)) {
                if (Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left) > 1 &&
                    Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top) > 1)
                  issues.push(`${a.name} overlaps ${b.name}`);
              }
            }
            // Check children as well: an outer panel fitting must not hide its diagram or controls.
            for (const selector of [".piano", ".guitar", ".selected-name", ".tone-list", ".add-button", ".playback-instrument button", ".instrument-controls .position-control input", ".clear"]) {
              for (const element of document.querySelectorAll(selector)) {
                const rect = element.getBoundingClientRect();
                if (!rect.width || !rect.height) {
                  issues.push(`${selector} has no rendered area`);
                  continue;
                }
                if (rect.left < -1 || rect.right > innerWidth + 1)
                  issues.push(`${selector} outside horizontal viewport: ${JSON.stringify(rect.toJSON())}`);
                for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
                  const style = getComputedStyle(ancestor);
                  const bounds = ancestor.getBoundingClientRect();
                  if (/(hidden|clip|auto|scroll)/.test(style.overflowX) && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1))
                    issues.push(`${selector} clipped horizontally by ${ancestor.className}`);
                  if (/(hidden|clip|auto|scroll)/.test(style.overflowY) && (rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1))
                    issues.push(`${selector} clipped vertically by ${ancestor.className}`);
                }
              }
            }
            const tray = document.querySelector(".tray-content");
            const trayList = document.querySelector(".tray-content ol");
            const items = [...document.querySelectorAll(".tray-item")].map((item) => item.getBoundingClientRect());
            const workspaceWidth = document.querySelector(".app")?.getBoundingClientRect().width ?? 0;
            const columns = workspaceWidth >= 1000 && innerWidth > innerHeight && innerHeight >= 501 ? 2 : 1;
            for (const [index, item] of items.entries()) {
              const previous = items[index - 1];
              const above = items[index - columns];
              if (index % columns !== 0 && (item.left < previous.right || Math.abs(item.top - previous.top) > 1))
                issues.push("tray columns overlap or are misaligned");
              if (above && (item.top < above.bottom || Math.abs(item.left - above.left) > 1))
                issues.push("tray rows overlap or are misaligned");
            }
            if (items.length === 12 && (!tray || tray.scrollHeight <= tray.clientHeight || !/auto|scroll/.test(getComputedStyle(tray).overflowY)))
              issues.push("long progression has no vertically scrollable tray container");
            if (trayList && trayList.scrollWidth > trayList.clientWidth + 1)
              issues.push("tray list overflows horizontally");
            return { documentWidth, documentHeight, scrollX, scrollY, boxes, issues };
          }, position);
          const state = `${chord}, focus ${position}, tray ${trayCount}`;
          measurements.push({ state, ...geometry });
          failures.push(...geometry.issues.map((issue) => `${state}: ${issue}`));
          if (((width === 360 && height === 640) || width >= 600) && chord === "C major" && position === 0 && trayCount !== 1)
            await page.screenshot({ path: testInfo.outputPath(`adaptive-${trayCount === 0 ? "empty" : "overflow"}.png`) });
        }
      }
    }
    const measurementPath = testInfo.outputPath("adaptive-layout-measurements.json");
    await writeFile(measurementPath, JSON.stringify(measurements, null, 2));
    await testInfo.attach("adaptive-layout-measurements", { path: measurementPath, contentType: "application/json" });
    expect(failures.slice(0, 12), `${failures.length} adaptive geometry failures at ${width}×${height}; full measurements attached`).toEqual([]);
  });
}

test("explore, collect, replay, remove and clear ephemeral chords", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openExplorer(page);
  await expect(page.getByRole("button", { name: "Tonnetz themes" })).toBeVisible();
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await expect(
    page.getByRole("group", { name: /Am notes on piano/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: /Am chord tones on a standard/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  await page.getByRole("button", { name: "C major", exact: true }).click();
  await page.getByRole("button", { name: "Add C to tray" }).click();
  await page.getByRole("button", { name: "Play Am from tray" }).click();
  await expect(
    page.getByRole("button", { name: "A minor", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Remove Am from tray" }).click();
  await expect(
    page.getByRole("button", { name: "Play Am from tray" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Clear tray" }).click();
  await expect(page.getByText("Drag a chord here to keep it")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("selected tray chords play together with current voicing and clear with the tray", async ({ page }) => {
  await installAudioProbe(page);
  await openExplorer(page);
  const playTogether = page.getByRole("button", { name: "Play 0 selected chords together" });
  await page.getByRole("button", { name: "Add C to tray" }).click();
  await page.getByRole("button", { name: "E minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Em to tray" }).click();
  await expect(playTogether).toBeDisabled();
  const selectC = page.getByRole("button", { name: "Add C 1 to layers" });
  await selectC.click();
  await expect(page.getByRole("button", { name: "Remove C 1 from layers" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Add Em 2 to layers" }).click();
  const layered = page.getByRole("button", { name: "Play 2 selected chords together" });
  await expect(layered).toBeEnabled();
  const assertNotes = async (midis: number[]) => {
    const expected = midis.map((midi) => 440 * 2 ** ((midi - 69) / 12));
    await expect.poll(() => page.evaluate(({ count, expected }) => {
      const actual = window.audioProbe.at(-1)?.frequency().slice(-count * 3).filter((_, index) => index % 3 === 0) ?? [];
      return actual.length === expected.length && actual.every((frequency, index) => Math.abs(frequency - expected[index]) < 0.001);
    }, { count: midis.length, expected })).toBe(true);
  };
  await layered.click();
  await assertNotes([48, 52, 55, 59]);
  await expect(layered).toBeEnabled();
  await page.getByRole("button", { name: "Guitar", exact: true }).click();
  await layered.click();
  const { playbackNotes, focusStops } = await import("../src/voicings");
  const guitarNotes = [...new Set([
    ...playbackNotes({ root: 0, quality: "major" }, focusStops[0], "guitar"),
    ...playbackNotes({ root: 4, quality: "minor" }, focusStops[0], "guitar"),
  ])];
  await assertNotes(guitarNotes);
  await page.getByRole("slider", { name: "Instrument focus" }).focus();
  await page.keyboard.press("End");
  await layered.click();
  await assertNotes([...new Set([
    ...playbackNotes({ root: 0, quality: "major" }, focusStops[3], "guitar"),
    ...playbackNotes({ root: 4, quality: "minor" }, focusStops[3], "guitar"),
  ])]);
  await page.getByRole("button", { name: "Play C from tray" }).click();
  await expect(page.getByRole("button", { name: "Remove C 1 from layers" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Remove Em from tray" }).click();
  await expect(page.getByRole("button", { name: "Play 1 selected chord together" })).toBeDisabled();
  await page.getByRole("button", { name: "Add C to tray" }).click();
  const duplicate = page.getByRole("button", { name: "Add C 2 to layers" });
  await duplicate.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Remove C 2 from layers" })).toHaveAttribute("aria-pressed", "true");
  await layered.click();
  await assertNotes(playbackNotes({ root: 0, quality: "major" }, focusStops[3], "guitar"));
  await page.getByRole("button", { name: "Clear tray" }).click();
  await expect(page.getByRole("button", { name: /selected chords together/ })).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".tray-item")).toHaveCount(0);
});

test("tray diagrams follow the instrument and position used for playback", async ({ page }) => {
  await openExplorer(page);
  await page.getByRole("button", { name: "Add C to tray" }).click();
  await expect(page.getByText("Your little progression")).toHaveCount(0);
  const diagram = page.locator(".tray-item .tray-voicing");
  const marked = () => diagram.locator("[data-note-midi]").evaluateAll((nodes) =>
    nodes.map((node) => Number((node as HTMLElement).dataset.noteMidi)).sort((a, b) => a - b));
  const { focusStops, playbackNotes } = await import("../src/voicings");
  const chord = { root: 0, quality: "major" } as const;
  expect(await marked()).toEqual(playbackNotes(chord, focusStops[0], "piano").sort((a, b) => a - b));
  await expect(diagram.locator(".octave-label")).toHaveText("C3");
  await page.getByRole("button", { name: "Guitar", exact: true }).click();
  await expect(diagram).toHaveClass(/tray-guitar/);
  expect(await marked()).toEqual(playbackNotes(chord, focusStops[0], "guitar").sort((a, b) => a - b));
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  await slider.focus();
  await page.keyboard.press("End");
  expect(await marked()).toEqual(playbackNotes(chord, focusStops[3], "guitar").sort((a, b) => a - b));
  await page.getByRole("button", { name: "Piano", exact: true }).click();
  expect(await marked()).toEqual(playbackNotes(chord, focusStops[3], "piano").sort((a, b) => a - b));
  await expect(diagram.locator(".octave-label")).toHaveText("C5");

  await page.getByRole("button", { name: "B minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Bm to tray" }).click();
  const highFSharp = page.getByRole("button", { name: "Play Bm from tray" }).locator("[data-note-midi='90']");
  await expect(highFSharp).toHaveClass(/black-key/);
  expect(await highFSharp.evaluate((key: SVGRectElement) => {
    const bounds = key.getBBox();
    return bounds.x + bounds.width < (key.ownerSVGElement?.viewBox.baseVal.width ?? 0);
  })).toBe(true);
});

test("reordering keeps duplicate chords and layer selection attached to their cards", async ({ page }) => {
  await openExplorer(page);
  await page.getByRole("button", { name: "Add C to tray" }).click();
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  await page.getByRole("button", { name: "Add Am 3 to layers" }).click();
  const cards = page.locator(".tray-item");
  await page.getByRole("button", { name: "Move Am 3", exact: true }).focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(cards.locator("b")).toHaveText(["Am", "C", "Am"]);
  await expect(cards.first().locator(".layer-toggle")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Play Am from tray" })).toHaveCount(2);
  await page.reload();
  await expect(cards).toHaveCount(0);
});

test("drag handle reorders cards without playing them", async ({ page, isMobile }) => {
  test.skip(isMobile, "Desktop pointer drag; mobile reorder is covered by keyboard and touch layout checks");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openExplorer(page);
  await page.getByRole("button", { name: "Add C to tray" }).click();
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  const first = page.getByRole("button", { name: "Move C 1" });
  const second = page.getByRole("button", { name: "Move Am 2" });
  const a = await first.boundingBox(), b = await second.boundingBox();
  if (!a || !b) throw new Error("Missing reorder handles");
  expect(b.y).toBeCloseTo(a.y);
  expect(b.x).toBeGreaterThan(a.x + a.width);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await expect(page.locator(".reorder-preview")).toBeVisible();
  await expect(page.locator(".tray-item.reordering")).toHaveCount(1);
  await expect(page.locator(".tray-item.reorder-after")).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator(".reorder-preview")).toHaveCount(0);
  await expect(page.locator(".tray-item b")).toHaveText(["Am", "C"]);
  await expect(page.getByRole("button", { name: "A minor", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Move C 2" }).press("ArrowLeft");
  await expect(page.locator(".tray-item b")).toHaveText(["C", "Am"]);
});
test("touch drag reorders saved chords", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Touch input runs in the mobile project");
  await page.setViewportSize({ width: 844, height: 600 });
  await openExplorer(page);
  await page.getByRole("button", { name: "Add C to tray" }).click();
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  const a = await page.getByRole("button", { name: "Move C 1" }).boundingBox();
  const b = await page.getByRole("button", { name: "Move Am 2" }).boundingBox();
  if (!a || !b) throw new Error("Missing reorder handles");
  const session = await page.context().newCDPSession(page);
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 + 6 };
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: end.x, y: end.y }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator(".tray-item b")).toHaveText(["Am", "C"]);
});
test("dragging at the phone tray edge scrolls to the next card", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Touch input runs in the mobile project");
  await page.setViewportSize({ width: 390, height: 844 });
  await openExplorer(page);
  await page.getByRole("button", { name: "Add C to tray" }).click();
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  for (let index = 0; index < 8; index++)
    await page.getByRole("button", { name: "Add Am to tray" }).click();
  const handle = await page.getByRole("button", { name: "Move C 1" }).boundingBox();
  const tray = await page.locator(".tray-content").boundingBox();
  if (!handle || !tray) throw new Error("Missing tray or reorder handle");
  const y = handle.y + handle.height / 2;
  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: handle.x + handle.width / 2, y }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: handle.x + handle.width / 2, y: tray.y + tray.height - 6 }] });
  await expect.poll(() => page.locator(".tray-content").evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator(".tray-item b").first()).toHaveText("Am");
});
test("pointer drag into tray and reload clears temporary collection", async ({
  page,
  isMobile,
}) => {
  await openExplorer(page);
  const tile = page.getByRole("button", { name: "C major", exact: true });
  const target = page.getByRole("region", {
    name: "Temporary progression tray",
  });
  await tile.scrollIntoViewIfNeeded();
  await expect
    .poll(() => tile.evaluate((el) => getComputedStyle(el).opacity))
    .toBe("1");
  const a = await tile.boundingBox();
  if (!a) throw new Error("Missing chord");
  const x = a.x + a.width / 2,
    y = a.y + a.height / 3;
  if (isMobile) {
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + 12, y: y + 12 }],
    });
    await expect(target).toHaveClass(/dragging/);
    const b = await target.boundingBox();
    if (!b) throw new Error("Missing tray");
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: b.x + 40, y: b.y + 40 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 12, y + 12);
    await expect(target).toHaveClass(/dragging/);
    const b = await target.boundingBox();
    if (!b) throw new Error("Missing tray");
    await page.mouse.move(b.x + 40, b.y + 40, { steps: 10 });
    await page.mouse.up();
  }
  await expect(
    page.getByRole("button", { name: "Play C from tray" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText("Drag a chord here to keep it")).toBeVisible();
});
test("reduced motion leaves everything usable and keyboard can collect", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openExplorer(page);
  const chord = page.getByRole("button", { name: "D major", exact: true });
  await chord.focus();
  await page.keyboard.press("Enter");
  await expect(chord).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Add D to tray" }).click();
  await expect(
    page.getByRole("button", { name: "Play D from tray" }),
  ).toBeVisible();
});

test("playback produces a real audio signal at the selected pitches", async ({
  page,
}) => {
  await installAudioProbe(page);
  await openExplorer(page);
  await page.getByRole("button", { name: "C major", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.audioProbe.length))
    .toBe(9);
  const signal = await page.evaluate(async () => {
    await new Promise((resolve) => setTimeout(resolve, 80));
    const probe = window.audioProbe[0];
    const samples = new Float32Array(probe.analyser.fftSize);
    probe.analyser.getFloatTimeDomainData(samples);
    return {
      peak: Math.max(...samples.map(Math.abs)),
      frequencies: probe.frequency(),
    };
  });
  expect(signal.peak).toBeGreaterThan(0.001);
  expect(signal.frequencies[0]).toBeCloseTo(130.8128, 2);
  expect(signal.frequencies[3]).toBeCloseTo(164.8138, 2);
  expect(signal.frequencies[6]).toBeCloseTo(195.9977, 2);
  await page.getByRole("button", { name: "C major", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.audioProbe.length))
    .toBe(18);
});

test("Tonnetz vertices play one note at the selected register and interiors play chords", async ({ page }, testInfo) => {
  await installAudioProbe(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openExplorer(page);
  const vertex = page.locator('.lattice-note[data-point-index="0"]');
  const selected = page.getByRole("button", { name: "C major", exact: true });
  const expectSound = async (trigger: () => Promise<void>, midis: number[]) => {
    const before = await page.evaluate(() => window.audioProbe.length);
    await trigger();
    await expect.poll(() => page.evaluate(() => window.audioProbe.length)).toBe(before + midis.length * 3);
    const frequencies = await page.evaluate((count) =>
      window.audioProbe.at(-1)!.frequency().slice(-count * 3).filter((_, index) => index % 3 === 0), midis.length);
    frequencies.forEach((frequency, index) =>
      expect(frequency).toBeCloseTo(440 * 2 ** ((midis[index] - 69) / 12), 3));
  };
  await expectSound(() => testInfo.project.name === "mobile" ? vertex.tap() : vertex.click(), [60]);
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  for (const [value, midi] of [[1, 48], [2, 60], [3, 72]] as const) {
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await expect(slider).toHaveValue(String(value));
    await expectSound(async () => { await vertex.focus(); await page.keyboard.press("Enter"); }, [midi]);
    await expect(selected).toHaveAttribute("aria-pressed", "true");
  }
  await expectSound(() => selected.click(), [72, 76, 79]);
});

test("instrument diagrams play marked notes alone and other diagram clicks as chords", async ({ page }, testInfo) => {
  await installAudioProbe(page);
  await openExplorer(page);
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  await slider.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(slider).toHaveValue("2");
  const piano = page.locator(".piano");
  const guitar = page.locator(".guitar");
  const playToggle = page.getByRole("button", { name: "Piano", exact: true });
  const expectNewSound = async (trigger: () => Promise<void>, midis: number[]) => {
    const before = await page.evaluate(() => window.audioProbe.length);
    await trigger();
    await expect.poll(() => page.evaluate(() => window.audioProbe.length)).toBe(before + midis.length * 3);
    const actual = await page.evaluate((count) =>
      window.audioProbe.at(-1)!.frequency().slice(-count * 3).filter((_, index) => index % 3 === 0),
      midis.length,
    );
    expect(actual).toHaveLength(midis.length);
    actual.forEach((frequency, index) =>
      expect(frequency).toBeCloseTo(440 * 2 ** ((midis[index] - 69) / 12), 3),
    );
  };
  const activate = async (selector: ReturnType<Page["locator"]>) => {
    if (testInfo.project.name === "mobile") await selector.tap();
    else await selector.click();
  };

  await expectNewSound(() => activate(piano.locator('[data-note-midi="60"] text')), [60]);
  await expectNewSound(() => activate(piano.locator(".white-key:not(.lit)").first()), [60, 64, 67]);
  await expectNewSound(() => activate(guitar.locator("[data-note-midi] .fret-note").first()), [67]);
  await expectNewSound(async () => {
    const board = guitar.locator(":scope > rect");
    const box = await board.boundingBox();
    if (!box) throw new Error("Missing guitar fretboard");
    const x = box.x + box.width * 0.05;
    const y = box.y + box.height * 0.5;
    if (testInfo.project.name === "mobile") await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  }, [67, 64, 60]);
  await expect(playToggle).toHaveAttribute("aria-pressed", "true");

  await expectNewSound(async () => {
    await piano.locator('[data-note-midi="64"]').focus();
    await page.keyboard.press("Enter");
  }, [64]);
  await expectNewSound(async () => {
    await guitar.locator('[data-note-midi="67"]').focus();
    await page.keyboard.press("Enter");
  }, [67]);
  await expectNewSound(async () => {
    await guitar.focus();
    await page.keyboard.press("Space");
  }, [67, 64, 60]);
  const count = await page.evaluate(() => window.audioProbe.length);
  const captionLocator = page.locator(".focus-caption");
  await captionLocator.scrollIntoViewIfNeeded();
  const caption = await captionLocator.boundingBox();
  if (!caption) throw new Error("Missing piano caption");
  const x = caption.x + caption.width / 2;
  const y = caption.y + caption.height / 2;
  if (testInfo.project.name === "mobile") await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  expect(await page.evaluate(() => window.audioProbe.length)).toBe(count);
});

test("shared slider crops both instruments to a steady range for each position", async ({
  page,
}) => {
  await openExplorer(page);
  await expect(page.locator(".piano")).toBeVisible();
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  const choose = async (value: string) => {
    await slider.focus();
    await page.keyboard.press("Home");
    for (let index = 0; index < Number(value); index++)
      await page.keyboard.press("ArrowUp");
  };
  const expectRanges = async (
    firstKey: number,
    keyCount: number,
    firstFret: number,
    fretCount: number,
  ) => {
    const keys = await page.locator(".piano [data-midi]").evaluateAll(
      (elements) => elements
        .map((element) => Number(element.getAttribute("data-midi")))
        .sort((a, b) => a - b),
    );
    expect(keys).toEqual(
      Array.from({ length: keyCount }, (_, index) => firstKey + index),
    );
    expect(await page.locator(".guitar .fret-number").allTextContents()).toEqual(
      Array.from({ length: fretCount }, (_, index) => String(firstFret + index)),
    );
    await expect(page.locator(".guitar .string")).toHaveCount(6);
  };
  const expectFingeringOnly = async () => {
    await expect(page.locator(".piano .lit")).toHaveCount(3);
    await expect(page.locator(".piano text")).toHaveCount(3);
    await expect(page.locator(".guitar [data-fret]")).toHaveCount(3);
    await expect(page.locator(".guitar .voicing-note")).toHaveCount(3);
  };
  await expect(slider).toHaveValue("0");
  await expectRanges(48, 48, 0, 13);
  await expect(page.locator(".piano .lit")).toHaveCount(12);
  const totalGuitar = await page.locator(".guitar [data-fret]").count();
  expect(totalGuitar).toBeGreaterThan(3);
  await choose("1");
  await expect(slider).toHaveValue("1");
  await expectRanges(48, 20, 0, 5);
  await expect(page.getByText("C3 · E3 · G3")).toBeVisible();
  await expectFingeringOnly();
  await expect(page.locator(".guitar .nut")).toHaveCount(1);
  await expect(page.locator('.guitar .voicing-note[data-fret="0"]')).toHaveCount(2);
  await choose("2");
  await expect(slider).toHaveValue("2");
  await expectRanges(60, 20, 3, 5);
  await expectFingeringOnly();
  await expect(page.locator(".guitar .nut")).toHaveCount(0);
  await expect(page.getByText("C4 · E4 · G4")).toBeVisible();
  await expect(
    page.getByRole("group", { name: /C chord tones on a standard/ }),
  ).toHaveAccessibleName(/frets 3 through 7, string 1 fret 3, string 2 fret 5, string 3 fret 5/);
  expect(
    await page
      .locator(".piano .lit")
      .evaluateAll((keys) =>
        keys.map((k) => Number(k.getAttribute("data-midi"))),
      ),
  ).toEqual([60, 64, 67]);
  await choose("3");
  await expect(slider).toHaveValue("3");
  await expectRanges(72, 20, 8, 5);
  await expectFingeringOnly();
  await expect(page.getByText("C5 · E5 · G5")).toBeVisible();
  const frets = await page
    .locator(".guitar .voicing-note")
    .evaluateAll((notes) =>
      notes.map((n) => Number(n.getAttribute("data-fret"))),
    );
  expect(frets.every((f) => f >= 8 && f <= 12)).toBe(true);
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await expect(slider).toHaveValue("3");
  await expect(page.getByText("A5 · C6 · E6")).toBeVisible();
  await expectRanges(72, 20, 8, 5);
  await expectFingeringOnly();
  await page.getByRole("button", { name: "B major", exact: true }).click();
  await expectRanges(72, 20, 8, 5);
  await expect(page.locator(".piano")).toHaveAccessibleName(/B5, D♯6, F♯6/);
  await expect(page.locator('.piano .lit[data-midi="90"]')).toHaveCount(1);
  await expect(page.locator('.guitar .voicing-note[data-fret="12"]')).toHaveCount(1);
  await page.getByRole("button", { name: "C major", exact: true }).click();
  await choose("0");
  await expect(slider).toHaveValue("0");
  await expectRanges(48, 48, 0, 13);
  await expect(page.locator(".piano .lit")).toHaveCount(12);
  await expect(page.locator(".guitar [data-fret]")).toHaveCount(totalGuitar);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("shared slider responds to direct touch or pointer input", async ({
  page,
  isMobile,
}) => {
  await openExplorer(page);
  await expect(page.locator(".piano")).toBeVisible();
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (!box) throw new Error("Missing focus slider");
  const position = { x: 9 + ((box.width - 18) * 2) / 3, y: box.height / 2 };
  if (isMobile) await slider.tap({ position });
  else await slider.click({ position });
  await expect(slider).toHaveValue("2");
  await expect(page.getByText("C4 · E4 · G4")).toBeVisible();
  await expect(page.locator(".guitar .voicing-note")).toHaveCount(3);
});

for (const [width, height] of [
  [320, 568],
  [375, 667],
  [390, 844],
  [667, 375],
]) {
  test(`compact layout keeps complete diagrams at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openExplorer(page);
    await expect(page.locator(".tile")).toHaveCount(24);
    await expect(
      page.getByRole("slider", { name: "Instrument focus" }),
    ).toBeVisible();
    const slider = page.getByRole("slider", { name: "Instrument focus" });
    const buttons = await page.locator(".playback-instrument").boundingBox();
    const control = await slider.boundingBox();
    if (!buttons || !control) throw new Error("Missing instrument buttons or position slider");
    expect(control.width).toBeGreaterThanOrEqual(44);
    expect(control.height).toBe(44);
    expect(control.x).toBeGreaterThanOrEqual(buttons.x + buttons.width);
    expect(Math.abs(control.y - buttons.y)).toBeLessThanOrEqual(1);
    await expect(page.locator(".playback-instrument button svg")).toHaveCount(2);
    await expect(page.locator(".instrument-label")).toHaveCount(0);

    for (const selector of [".tonnetz", ".piano", ".guitar"]) {
      const diagram = page.locator(selector);
      const box = await diagram.boundingBox();
      if (!box) throw new Error(`Missing ${selector}`);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(
        await diagram.evaluate((el) => {
          if (!(el instanceof SVGSVGElement)) return false;
          const view = el.viewBox.baseVal;
          // The decorative Tonnetz glow intentionally extends beyond the viewBox.
          const shapes = el.classList.contains("tonnetz")
            ? [...el.querySelectorAll(".tile polygon, .lattice-notes circle")]
            : [el];
          return shapes.every((shape) => {
            if (!(shape instanceof SVGGraphicsElement)) return false;
            const content = shape.getBBox();
            return (
              content.x >= view.x &&
              content.y >= view.y &&
              content.x + content.width <= view.x + view.width &&
              content.y + content.height <= view.y + view.height
            );
          });
        }),
      ).toBe(true);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width === 390) {
      const guitar = await page.locator(".guitar").boundingBox();
      expect(guitar && guitar.y + guitar.height).toBeLessThan(700);
    }
  });
}

test("position control sits beside instrument buttons and remains usable after scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 320 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openExplorer(page);
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  const initial = await slider.boundingBox();
  if (!initial) throw new Error("Missing position slider");
  const buttons = await page.locator(".playback-instrument").boundingBox();
  if (!buttons) throw new Error("Missing instrument buttons");
  expect(initial.x).toBeGreaterThanOrEqual(buttons.x + buttons.width);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(44);
  await slider.press("End");
  await expect(slider).toHaveValue("3");
  await expect(page.getByText("C5 · E5 · G5")).toBeVisible();
});

test("position control updates both instruments and preserves focus through rotation and desktop", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 700 });
  await openExplorer(page);
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await expect(
    page.getByRole("slider", { name: "Volume", exact: true }),
  ).toHaveCount(0);
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  await expect(page.locator(".instrument-controls").getByRole("slider")).toHaveCount(1);
  await slider.focus();
  await page.keyboard.press("End");
  await expect(slider).toHaveValue("3");
  await expect(slider).toHaveAttribute("aria-valuetext", "High");
  await expect(page.getByText("C5 · E5 · G5")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(slider).toHaveValue("2");
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  await page.getByText("Help", { exact: true }).click();
  await expect(
    page.getByText(/Tap a note to hear it alone, or a triangle to hear its chord/),
  ).toBeVisible();
  await page.getByText("Help", { exact: true }).click();
  for (const viewport of [
    { width: 667, height: 375 },
    { width: 1280, height: 900 },
    { width: 390, height: 700 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(
      page.getByRole("button", { name: "A minor", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(slider).toHaveValue("2");
    await expect(page.getByText("A4 · C5 · E5")).toBeVisible();
    await expect(page.locator(".guitar .voicing-note")).toHaveCount(3);
    await expect(
      page.getByRole("button", { name: "Play Am from tray" }),
    ).toBeVisible();
  }
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "All");
  await expect(page.locator(".piano .lit")).toHaveCount(12);
});

test("sound matches the chosen instrument and position, including slider changes and tray replay", async ({
  page,
}) => {
  await installAudioProbe(page);
  await openExplorer(page);
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  const expected = {
    Piano: [
      [130.8128, 164.8138, 195.9977],
      [130.8128, 164.8138, 195.9977],
      [261.6256, 329.6276, 391.9954],
      [523.2511, 659.2551, 783.9909],
    ],
    Guitar: [
      [329.6276, 261.6256, 195.9977],
      [329.6276, 261.6256, 195.9977],
      [391.9954, 329.6276, 261.6256],
      [523.2511, 391.9954, 329.6276],
    ],
  };
  const assertSound = async (frequencies: number[]) => {
    await expect
      .poll(async () => {
        const actual = await page.evaluate(
          () =>
            window.audioProbe[0]
              ?.frequency()
              .slice(-9)
              .filter((_, i) => i % 3 === 0) ?? [],
        );
        return (
          actual.length === 3 &&
          actual.every((f, i) => Math.abs(f - frequencies[i]) < 0.001)
        );
      })
      .toBe(true);
    const peak = await page.evaluate(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
      const probe = window.audioProbe.at(-9);
      if (!probe) throw new Error("Missing sounding voice");
      const samples = new Float32Array(probe.analyser.fftSize);
      probe.analyser.getFloatTimeDomainData(samples);
      return Math.max(...samples.map(Math.abs));
    });
    expect(peak).toBeGreaterThan(0.001);
  };
  for (const name of ["Piano", "Guitar"] as const) {
    const button = page.getByRole("button", { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await slider.focus();
    await page.keyboard.press("Home");
    await assertSound(expected[name][0]);
    for (let position = 1; position <= 3; position++) {
      await slider.focus();
      await page.keyboard.press("ArrowUp");
      await expect(slider).toHaveValue(String(position));
      await assertSound(expected[name][position]);
    }
  }
  await page.getByRole("button", { name: "Add C to tray" }).click();
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Play C from tray" }).click();
  await assertSound(expected.Guitar[3]);
  await expect(
    page.getByRole("button", { name: "Guitar", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("more chords scrolls from diminished triads to sevenths and keeps selections", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await installAudioProbe(page);
  await openExplorer(page);
  const toggle = page.getByRole("button", { name: "More chords", exact: true });
  const panel = page.getByRole("region", { name: "More chords" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.press("Enter");
  await expect(panel.getByRole("button")).toHaveCount(48);
  await panel.getByRole("button", { name: "C diminished triad", exact: true }).click();
  await expect(page.locator(".selected-name h2")).toHaveText("Cdim");
  const seventh = panel.getByRole("button", { name: "B minor seventh", exact: true });
  await seventh.click();
  await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(seventh).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".tone-list > span")).toHaveCount(4);
  await toggle.click();
  await expect(panel).toBeHidden();
  await page.getByRole("button", { name: "Add Bm7 to tray" }).click();
  const before = await page.evaluate(() => window.audioProbe.length);
  await page.getByRole("button", { name: "Play Bm7 from tray" }).click();
  await expect.poll(() => page.evaluate(() => window.audioProbe.length)).toBe(before + 12);
});
