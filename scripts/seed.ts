import { config as loadDotEnv } from "dotenv";
import { assertSeedingAllowed } from "../src/lib/seed-policy";

loadDotEnv({ path: ".env.local" });
assertSeedingAllowed(process.env);

const [{ db, closeDatabase }, { appSettings }] = await Promise.all([
  import("../src/db"),
  import("../src/db/schema"),
]);

try {
  await db.insert(appSettings).values({ id: 1 }).onConflictDoNothing();
} finally {
  await closeDatabase();
}
