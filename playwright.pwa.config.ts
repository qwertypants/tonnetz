import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "pwa.spec.ts",
  outputDir: "test-results/pwa",
  use: { ...devices["Desktop Chrome"], channel: "chromium" },
});
