import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import type { ApplicationRole } from "@/lib/roles";
import { authAccount, authUser } from "@/db/schema";

export async function createAuthTestUser({
  role = "warga",
  regionId = null,
}: {
  role?: ApplicationRole;
  regionId?: string | null;
} = {}) {
  const id = randomUUID();
  const email = `auth-${id}@example.test`;
  const password = `Test-${id}-secure-password`;
  const name = "Integration Test User";
  const hashedPassword = await hashPassword(password);

  await db.transaction(async (transaction) => {
    await transaction.insert(authUser).values({
      id,
      name,
      email,
      emailVerified: true,
      role,
      regionId,
    });
    await transaction.insert(authAccount).values({
      id: randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: hashedPassword,
    });
  });

  return {
    id,
    email,
    password,
    name,
    cleanup: async () => {
      await db.delete(authUser).where(eq(authUser.id, id));
    },
  };
}
