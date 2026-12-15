import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  // Outside /app: results written inside it would set off the watch build.
  outputDir: "/tmp/playwright-results",
  reporter: [["list"], ["html", { outputFolder: "/tmp/playwright-report", open: "never" }]],
  use: { baseURL: process.env.VANTAGE_URL },
});
