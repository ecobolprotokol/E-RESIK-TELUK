import { afterAll, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { closeDatabase, db } from "../../src/db";
import { auditLogs, appSettings } from "../../src/db/schema";

afterAll(async () => {
  await closeDatabase();
});

it("connects to the configured PostgreSQL database", async () => {
  const [result] = await db.execute<{ value: number }>(
    sql`select 1::integer as value`,
  );

  expect(result?.value).toBe(1);
});

it("loads persisted application settings with README defaults", async () => {
  const [settings] = await db.select().from(appSettings).limit(1);

  expect(settings).toMatchObject({
    id: 1,
    municipalityName: "Kelurahan Teluk",
    dueDay: 10,
    lateFeeEnabled: false,
    lateFeeMaximumRupiah: null,
    bankAccountNumber: null,
    cancellationApprovalThresholdRupiah: BigInt(500000),
    documentSigner: null,
  });
});

it("enforces application setting constraints", async () => {
  await expect(db.insert(appSettings).values({ id: 2 })).rejects.toThrow();
  await expect(
    db
      .update(appSettings)
      .set({ lateFeeEnabled: true })
      .where(eq(appSettings.id, 1)),
  ).rejects.toThrow();
});

it("rejects audit log updates and rolls back the test row", async () => {
  await expect(
    db.transaction(async (transaction) => {
      const [entry] = await transaction
        .insert(auditLogs)
        .values({ action: "integration_test", entityType: "settings" })
        .returning({ id: auditLogs.id });

      if (!entry) {
        throw new Error("Audit log insert returned no row");
      }

      await transaction
        .update(auditLogs)
        .set({ action: "modified" })
        .where(eq(auditLogs.id, entry.id));
    }),
  ).rejects.toMatchObject({
    cause: expect.objectContaining({ message: "audit_logs are append-only" }),
  });
});

it("rejects audit log deletes and rolls back the test row", async () => {
  await expect(
    db.transaction(async (transaction) => {
      const [entry] = await transaction
        .insert(auditLogs)
        .values({ action: "integration_test", entityType: "settings" })
        .returning({ id: auditLogs.id });

      if (!entry) {
        throw new Error("Audit log insert returned no row");
      }

      await transaction.delete(auditLogs).where(eq(auditLogs.id, entry.id));
    }),
  ).rejects.toMatchObject({
    cause: expect.objectContaining({ message: "audit_logs are append-only" }),
  });
});
