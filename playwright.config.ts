import { devices } from "@playwright/test";

export default {
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 8000,
  fullyParallel: true,
  projects: [
    {
      name: "chromium",
      use: { launchOptions: { executablePath: process.env.CHROME_BIN } },
    },
    {
      name: "firefox",
      // The first page takes longer to open than in the other browsers.
      timeout: 20_000,
      use: { browserName: "firefox" },
    },
    {
      name: "webkit",
      timeout: 20_000,
      use: { ...devices["Desktop Safari"], deviceScaleFactor: 1 },
    },
  ],
};
