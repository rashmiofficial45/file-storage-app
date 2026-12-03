import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3217";

export default defineConfig({
  testDir: "./tests/browser",
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...(process.env.PLAYWRIGHT_CHANNEL && { channel: process.env.PLAYWRIGHT_CHANNEL }),
  },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [{
    command: "npm run start -- --hostname localhost --port 3217",
    port: 3217,
  }, {
    command: "node node_modules/vite/bin/vite.js --config tests/fixtures/dashboard/vite.config.mjs --host 127.0.0.1 --port 3218 --strictPort",
    port: 3218,
  }],
});
