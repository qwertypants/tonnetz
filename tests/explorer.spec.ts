import { test, expect, type Page } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { installAudioProbe } from "./audio-probe";

async function openExplorer(page: Page) {
  await page.goto("./", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".app")).toHaveCSS("position", "relative");
  await page.evaluate(() => document.fonts.ready);
}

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
  expect(inner.footer.bottom).toBeLessThanOrEqual(780 - insets.bottom);
  expect([inner.width, inner.height]).toEqual([664, 780]);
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
              [".tray-item button", document.querySelectorAll(".tray-item").length * 3],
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
            if (scrollX !== 0 || scrollY !== 0) issues.push(`setup scrolled document to ${scrollX},${scrollY}`);
            if (documentWidth > innerWidth + 1 || documentHeight > innerHeight + 1)
              issues.push(`document ${documentWidth}×${documentHeight} exceeds viewport ${innerWidth}×${innerHeight}`);
            for (const box of boxes) {
              if (box.x < -1 || box.y < -1 || box.x + box.width > innerWidth + 1 || box.y + box.height > innerHeight + 1)
                issues.push(`${box.name} outside viewport: ${JSON.stringify(box)}`);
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
                if (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1)
                  issues.push(`${selector} outside viewport: ${JSON.stringify(rect.toJSON())}`);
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
            if (items.some((item) => Math.abs(item.top - items[0].top) > 1)) issues.push("tray items wrapped to multiple rows");
            if (items.length === 12 && ![tray, trayList].some((element) => element && element.scrollWidth > element.clientWidth && /auto|scroll/.test(getComputedStyle(element).overflowX)))
              issues.push("long progression has no horizontally scrollable tray container");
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
  await expect(page.getByRole("link", { name: "Tonnetz home" })).toBeVisible();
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
