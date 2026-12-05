import type { Page } from "@playwright/test";

declare global {
  interface Window {
    audioProbe: { analyser: AnalyserNode; frequency: () => number[] }[];
  }
}
export async function installAudioProbe(page: Page) {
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
