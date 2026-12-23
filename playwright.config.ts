export default {
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 8000,
  fullyParallel: true,
  use: { launchOptions: { executablePath: process.env.CHROME_BIN } },
};
