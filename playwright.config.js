import { defineConfig } from "@playwright/test";
const local = "http://127.0.0.1:4186/gates-to-os/";
export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  workers: 3,
  timeout: 30000,
  use: {
    baseURL: process.env.LIVE_URL ?? local,
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium", channel: process.env.CHROME_CHANNEL },
    },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: process.env.LIVE_URL
    ? undefined
    : {
        command: "npm run build && node scripts/serve.js",
        url: local,
        reuseExistingServer: false,
        env: { PORT: "4186", BASE_PATH: "/gates-to-os/", SERVE_DIST: "1" },
      },
});
