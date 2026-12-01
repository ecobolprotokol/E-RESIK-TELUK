import { config as loadDotEnv } from "dotenv";
import { assertDatabaseSetupAllowed } from "../src/lib/database-setup-policy";

loadDotEnv({ path: ".env.local" });
assertDatabaseSetupAllowed(process.env, "seeding");

const [{ db, closeDatabase }, { appSettings }] = await Promise.all([
  import("../src/db"),
  import("../src/db/schema"),
]);

try {
  await db.insert(appSettings).values({ id: 1 }).onConflictDoNothing();
} finally {
  await closeDatabase();
}
