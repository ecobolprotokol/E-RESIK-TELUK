import { afterAll, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { closeDatabase, db } from "../../src/db";

afterAll(async () => {
  await closeDatabase();
});

it("connects to the configured PostgreSQL database", async () => {
  const [result] = await db.execute<{ value: number }>(
    sql`select 1::integer as value`,
  );

  expect(result?.value).toBe(1);
});
