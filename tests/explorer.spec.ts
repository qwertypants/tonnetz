import { test, expect, type Page } from "@playwright/test";

async function openExplorer(page: Page) {
  await page.goto("./", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".app")).toHaveCSS("position", "relative");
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

declare global {
  interface Window {
    audioProbe: { analyser: AnalyserNode; frequency: () => number[] }[];
  }
}
async function installAudioProbe(page: Page) {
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
}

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

test("shared slider focuses both instruments while preserving other chord positions", async ({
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
  await expect(slider).toHaveValue("0");
  await expect(page.locator(".piano .lit")).toHaveCount(12);
  const totalGuitar = await page.locator(".guitar [data-fret]").count();
  expect(totalGuitar).toBeGreaterThan(3);
  await choose("1");
  await expect(slider).toHaveValue("1");
  await expect(page.getByText("Play C3 · E3 · G3")).toBeVisible();
  await expect(page.locator(".piano .lit")).toHaveCount(3);
  await expect(page.locator(".piano .context-key")).toHaveCount(9);
  await expect(page.locator(".guitar .voicing-note")).toHaveCount(3);
  await expect(page.locator(".guitar .context-note")).toHaveCount(
    totalGuitar - 3,
  );
  await choose("2");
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
  await choose("3");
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
  await choose("0");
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
  await openExplorer(page);
  await expect(page.locator(".piano")).toBeVisible();
  const slider = page.getByRole("slider", { name: "Instrument focus" });
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (!box) throw new Error("Missing focus slider");
  const vertical =
    (await slider.getAttribute("aria-orientation")) === "vertical";
  const position = vertical
    ? { x: box.width / 2, y: 9 + (box.height - 18) / 3 }
    : { x: 12 + ((box.width - 24) * 2) / 3, y: box.height / 2 };
  if (isMobile) await slider.tap({ position });
  else await slider.click({ position });
  await expect(slider).toHaveValue("2");
  await expect(page.getByText("Play C4 · E4 · G4")).toBeVisible();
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
    const rail = await page.locator(".position-rail").boundingBox();
    if (!rail) throw new Error("Missing position rail");
    const slider = page.getByRole("slider", { name: "Instrument focus" });
    const initial = await slider.boundingBox();
    if (!initial) throw new Error("Missing position slider");
    expect(initial.height).toBeCloseTo(height / 2, 0);
    const canScroll = await page.evaluate(
      () => document.documentElement.scrollHeight > innerHeight,
    );
    if (canScroll) {
      await page.mouse.wheel(0, height);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      const scrolled = await slider.boundingBox();
      if (!scrolled) throw new Error("Missing position slider after scrolling");
      expect(scrolled.y).toBeCloseTo(initial.y, 0);
      expect(scrolled.height).toBeCloseTo(initial.height, 0);
      await page.evaluate(() => scrollTo(0, 0));
    }

    for (const selector of [".tonnetz", ".piano", ".guitar"]) {
      const diagram = page.locator(selector);
      const box = await diagram.boundingBox();
      if (!box) throw new Error(`Missing ${selector}`);
      expect(box.x).toBeGreaterThanOrEqual(rail.x + rail.width);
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

test("position rail updates both instruments and preserves focus through rotation and desktop", async ({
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
  await expect(slider).toHaveAttribute("aria-orientation", "vertical");
  await slider.focus();
  await page.keyboard.press("End");
  await expect(slider).toHaveValue("3");
  await expect(slider).toHaveAttribute("aria-valuetext", "High");
  await expect(page.getByText("Play C5 · E5 · G5")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(slider).toHaveValue("2");
  await page.getByRole("button", { name: "A minor", exact: true }).click();
  await page.getByRole("button", { name: "Add Am to tray" }).click();
  await page.getByText("Help", { exact: true }).click();
  await expect(
    page.getByText(/Tap a triangle to hear its chord/),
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
    await expect(page.getByText("Play A4 · C5 · E5")).toBeVisible();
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
