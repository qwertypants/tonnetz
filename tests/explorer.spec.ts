import { test, expect } from "@playwright/test";
test("explore, collect, replay, remove and clear ephemeral chords", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Follow your ear." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await expect(
    page.getByRole("img", { name: /Am notes on piano/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Am chord tones on a standard/ }),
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
test("pointer drag into tray and reload clears temporary collection", async ({
  page,
  isMobile,
}) => {
  await page.goto("./");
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
  await page.goto("./");
  const chord = page.getByRole("button", { name: "D major", exact: true });
  await chord.focus();
  await page.keyboard.press("Enter");
  await expect(chord).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Add D to tray" }).click();
  await expect(
    page.getByRole("button", { name: "Play D from tray" }),
  ).toBeVisible();
});

declare global {
  interface Window {
    audioProbe: { analyser: AnalyserNode; frequency: () => number[] }[];
  }
}
test("playback produces a real audio signal at the selected pitches", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.audioProbe = [];
    const createGain = AudioContext.prototype.createGain;
    const createOscillator = AudioContext.prototype.createOscillator;
    const frequencies: OscillatorNode[] = [];
    AudioContext.prototype.createOscillator = function () {
      const oscillator = createOscillator.call(this);
      frequencies.push(oscillator);
      return oscillator;
    };
    AudioContext.prototype.createGain = function () {
      const gain = createGain.call(this),
        analyser = this.createAnalyser();
      gain.connect(analyser);
      window.audioProbe.push({
        analyser,
        frequency: () => frequencies.map((o) => o.frequency.value),
      });
      return gain;
    };
  });
  await page.goto("./");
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

test("shared slider focuses both instruments while preserving other chord positions", async ({
  page,
}) => {
  await page.goto("./");
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  await expect(slider).toHaveValue("0");
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await expect(page.locator(".piano .lit")).toHaveCount(12);
  const totalGuitar = await page.locator(".guitar [data-fret]").count();
  expect(totalGuitar).toBeGreaterThan(3);
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("1");
  await expect(page.getByText("Play C3 · E3 · G3")).toBeVisible();
  await expect(page.locator(".piano .lit")).toHaveCount(3);
  await expect(page.locator(".piano .context-key")).toHaveCount(9);
  await expect(page.locator(".guitar .voicing-note")).toHaveCount(3);
  await expect(page.locator(".guitar .context-note")).toHaveCount(
    totalGuitar - 3,
  );
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("2");
  await expect(page.getByText("Play C4 · E4 · G4")).toBeVisible();
  await expect(
    page.getByRole("img", { name: /C chord tones on a standard/ }),
  ).toHaveAccessibleName(/string 1 fret 3, string 2 fret 5, string 3 fret 5/);
  expect(
    await page
      .locator(".piano .lit")
      .evaluateAll((keys) =>
        keys.map((k) => Number(k.getAttribute("data-midi"))),
      ),
  ).toEqual([60, 64, 67]);
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("3");
  await expect(page.getByText("Play C5 · E5 · G5")).toBeVisible();
  const frets = await page
    .locator(".guitar .voicing-note")
    .evaluateAll((notes) =>
      notes.map((n) => Number(n.getAttribute("data-fret"))),
    );
  expect(frets.every((f) => f >= 8 && f <= 12)).toBe(true);
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await expect(slider).toHaveValue("3");
  await expect(page.getByText("Play A5 · C6 · E6")).toBeVisible();
  await expect(page.locator(".piano .context-key")).toHaveCount(9);
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(slider).toHaveValue("0");
  await expect(page.locator(".piano .lit")).toHaveCount(12);
  await expect(page.locator(".guitar .context-note")).toHaveCount(0);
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
  await page.goto("./");
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (!box) throw new Error("Missing focus slider");
  const position = { x: 12 + ((box.width - 24) * 2) / 3, y: box.height / 2 };
  if (isMobile) await slider.tap({ position });
  else await slider.click({ position });
  await expect(slider).toHaveValue("2");
  await expect(page.getByText("Play C4 · E4 · G4")).toBeVisible();
  await expect(page.locator(".guitar .voicing-note")).toHaveCount(3);
});
