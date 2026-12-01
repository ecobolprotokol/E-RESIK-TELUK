import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  pgTable,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const appSettings = pgTable(
  "app_settings",
  {
    id: smallint("id").primaryKey().default(1),
    municipalityName: text("municipality_name")
      .notNull()
      .default("Kelurahan Teluk"),
    municipalityAddress: text("municipality_address"),
    dueDay: smallint("due_day").notNull().default(10),
    lateFeeEnabled: boolean("late_fee_enabled").notNull().default(false),
    lateFeeMaximumRupiah: bigint("late_fee_maximum_rupiah", {
      mode: "bigint",
    }),
    bankAccountNumber: text("bank_account_number"),
    cancellationApprovalThresholdRupiah: bigint(
      "cancellation_approval_threshold_rupiah",
      { mode: "bigint" },
    )
      .notNull()
      .default(sql`500000`),
    documentSigner: text("document_signer"),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("app_settings_singleton_check", sql`${table.id} = 1`),
    check("app_settings_due_day_check", sql`${table.dueDay} BETWEEN 1 AND 31`),
    check(
      "app_settings_late_fee_maximum_check",
      sql`${table.lateFeeMaximumRupiah} IS NULL OR ${table.lateFeeMaximumRupiah} >= 0`,
    ),
    check(
      "app_settings_late_fee_requires_maximum_check",
      sql`NOT ${table.lateFeeEnabled} OR ${table.lateFeeMaximumRupiah} IS NOT NULL`,
    ),
    check(
      "app_settings_cancellation_threshold_check",
      sql`${table.cancellationApprovalThresholdRupiah} >= 0`,
    ),
  ],
);
