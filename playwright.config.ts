import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testIgnore: "**/pwa.spec.ts",
  use: { baseURL: "http://127.0.0.1:5189/tonnetz/" },
  projects: [
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "npm run dev -- --port 5189",
    url: "http://127.0.0.1:5189/tonnetz/",
    reuseExistingServer: !process.env.CI,
  },
});
