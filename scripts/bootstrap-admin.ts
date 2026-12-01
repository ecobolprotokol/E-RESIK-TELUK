import { config as loadDotEnv } from "dotenv";
import { assertDatabaseSetupAllowed } from "../src/lib/database-setup-policy";
import { getEnvironment } from "../src/env";

loadDotEnv({ path: ".env.local" });
assertDatabaseSetupAllowed(process.env, "administrator bootstrap");

const {
  BOOTSTRAP_ADMIN_NAME,
  BOOTSTRAP_ADMIN_EMAIL,
  BOOTSTRAP_ADMIN_PASSWORD,
} = getEnvironment();

if (
  BOOTSTRAP_ADMIN_NAME === undefined ||
  BOOTSTRAP_ADMIN_EMAIL === undefined ||
  BOOTSTRAP_ADMIN_PASSWORD === undefined
) {
  throw new Error(
    "Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD before bootstrapping.",
  );
}

const { bootstrapAdmin } = await import("../src/server/auth/bootstrap-admin");
const { closeDatabase } = await import("../src/db");

try {
  await bootstrapAdmin({
    name: BOOTSTRAP_ADMIN_NAME,
    email: BOOTSTRAP_ADMIN_EMAIL,
    password: BOOTSTRAP_ADMIN_PASSWORD,
  });
  process.stdout.write("Akun Ketua awal tersedia.\n");
} finally {
  await closeDatabase();
}
