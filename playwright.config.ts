import { defineConfig } from "@playwright/test";
import { config as loadDotEnv } from "dotenv";

loadDotEnv({ path: ".env.local" });

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL,
  },
  webServer: {
    command: "pnpm dev",
    url: baseURL,
    reuseExistingServer: true,
  },
});
