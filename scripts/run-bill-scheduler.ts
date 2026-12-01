import { config as loadDotEnv } from "dotenv";
import { getEnvironment } from "../src/env";

loadDotEnv({ path: ".env.local" });

const { APP_URL, CRON_SECRET } = getEnvironment();
const response = await fetch(new URL("/api/cron/generate-bills", APP_URL), {
  method: "POST",
  headers: { authorization: `Bearer ${CRON_SECRET}` },
});
const responseBody: unknown = await response.json();

if (!response.ok) {
  const message =
    typeof responseBody === "object" &&
    responseBody !== null &&
    "message" in responseBody &&
    typeof responseBody.message === "string"
      ? responseBody.message
      : `Tugas jadwal gagal dengan status ${response.status}.`;
  throw new Error(message);
}

process.stdout.write(`${JSON.stringify(responseBody)}\n`);
