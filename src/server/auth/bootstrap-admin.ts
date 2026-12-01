import { randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { authAccount, authUser } from "@/db/schema";

export interface BootstrapAdminInput {
  name: string;
  email: string;
  password: string;
}

export async function bootstrapAdmin({
  name,
  email,
  password,
}: BootstrapAdminInput): Promise<void> {
  const normalizedEmail = email.toLowerCase();

  await db.transaction(async (transaction) => {
    await transaction.execute(
      sql`select pg_advisory_xact_lock(hashtextextended('eresik-bootstrap-admin', 0))`,
    );

    const [existingUser] = await transaction
      .select({
        id: authUser.id,
        role: authUser.role,
        isActive: authUser.isActive,
        emailVerified: authUser.emailVerified,
      })
      .from(authUser)
      .where(eq(authUser.email, normalizedEmail))
      .limit(1);

    if (existingUser) {
      const [credentialAccount] = await transaction
        .select({ password: authAccount.password })
        .from(authAccount)
        .where(
          and(
            eq(authAccount.userId, existingUser.id),
            eq(authAccount.providerId, "credential"),
          ),
        )
        .limit(1);

      if (
        existingUser.role !== "ketua" ||
        !existingUser.isActive ||
        !existingUser.emailVerified ||
        !credentialAccount?.password ||
        !(await verifyPassword({
          hash: credentialAccount.password,
          password,
        }))
      ) {
        throw new Error(
          "Akun bootstrap sudah ada dengan konfigurasi berbeda; tidak ada perubahan yang dilakukan.",
        );
      }

      return;
    }

    const [anyUser] = await transaction
      .select({ id: authUser.id })
      .from(authUser)
      .limit(1);

    if (anyUser) {
      throw new Error(
        "Akun bootstrap hanya dapat dibuat ketika belum ada pengguna.",
      );
    }

    const userId = randomUUID();
    const hashedPassword = await hashPassword(password);

    await transaction.insert(authUser).values({
      id: userId,
      name,
      email: normalizedEmail,
      emailVerified: true,
      role: "ketua",
    });

    await transaction.insert(authAccount).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: hashedPassword,
    });
  });
}
