import { config as loadDotEnv } from "dotenv";
import { defineConfig } from "drizzle-kit";
import { getEnvironment } from "./src/env";

loadDotEnv({ path: ".env.local" });

export default defineConfig({
  schema: "./src/db/schema/**/*.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: getEnvironment().DATABASE_URL,
  },
  strict: true,
  verbose: true,
});
