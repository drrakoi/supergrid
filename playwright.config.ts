export default {
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 8000,
  use: { launchOptions: { executablePath: process.env.CHROME_BIN } },
};
