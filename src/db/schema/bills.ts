import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authUser } from "./auth";
import { customerCategories } from "./categories";
import { customers } from "./customers";
import { regions } from "./regions";
import { tariffs } from "./tariffs";

export const billStatuses = [
  "draf",
  "terbit",
  "sebagian",
  "lunas",
  "dibatalkan",
] as const;
export const billStatusEnum = pgEnum("bill_status", billStatuses);

export const bills = pgTable(
  "bills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentNumber: text("document_number"),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    tariffId: uuid("tariff_id")
      .notNull()
      .references(() => tariffs.id, { onDelete: "restrict" }),
    regionId: text("region_id")
      .notNull()
      .references(() => regions.id, { onDelete: "restrict" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => customerCategories.id, { onDelete: "restrict" }),
    customerCode: text("customer_code").notNull(),
    customerName: text("customer_name").notNull(),
    customerAddress: text("customer_address").notNull(),
    regionName: text("region_name").notNull(),
    categoryName: text("category_name").notNull(),
    period: date("period", { mode: "string" }).notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    amountRupiah: integer("amount_rupiah").notNull(),
    lateFeeRupiah: integer("late_fee_rupiah").notNull().default(0),
    paidRupiah: integer("paid_rupiah").notNull().default(0),
    status: billStatusEnum("status").notNull().default("draf"),
    issuedAt: timestamp("issued_at", { withTimezone: true, mode: "date" }),
    createdBy: text("created_by").references(() => authUser.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("bills_document_number_unique").on(table.documentNumber),
    uniqueIndex("bills_customer_period_unique").on(
      table.customerId,
      table.period,
    ),
    index("bills_region_period_idx").on(table.regionId, table.period),
    index("bills_status_due_date_idx").on(table.status, table.dueDate),
    check(
      "bills_document_number_format_check",
      sql`${table.documentNumber} IS NULL OR ${table.documentNumber} ~ '^TAG-[0-9]{4}-[0-9]{6}$'`,
    ),
    check(
      "bills_period_first_day_check",
      sql`EXTRACT(DAY FROM ${table.period}) = 1`,
    ),
    check(
      "bills_amount_positive_check",
      sql`${table.amountRupiah} > 0 AND ${table.lateFeeRupiah} >= 0 AND ${table.paidRupiah} >= 0`,
    ),
    check(
      "bills_paid_amount_check",
      sql`${table.paidRupiah} <= ${table.amountRupiah} + ${table.lateFeeRupiah}`,
    ),
    check(
      "bills_issue_state_check",
      sql`(${table.status} = 'draf' AND ${table.documentNumber} IS NULL AND ${table.issuedAt} IS NULL AND ${table.paidRupiah} = 0) OR (${table.status} <> 'draf' AND ${table.documentNumber} IS NOT NULL AND ${table.issuedAt} IS NOT NULL)`,
    ),
    check(
      "bills_payment_state_check",
      sql`(${table.status} IN ('draf', 'terbit', 'dibatalkan') AND ${table.paidRupiah} = 0) OR (${table.status} = 'sebagian' AND ${table.paidRupiah} > 0 AND ${table.paidRupiah} < ${table.amountRupiah} + ${table.lateFeeRupiah}) OR (${table.status} = 'lunas' AND ${table.paidRupiah} = ${table.amountRupiah} + ${table.lateFeeRupiah})`,
    ),
  ],
);

export const billNumberCounters = pgTable(
  "bill_number_counters",
  {
    year: smallint("year").primaryKey(),
    lastNumber: integer("last_number").notNull().default(0),
  },
  (table) => [
    check(
      "bill_number_counters_year_check",
      sql`${table.year} BETWEEN 1 AND 9999`,
    ),
    check(
      "bill_number_counters_last_number_check",
      sql`${table.lastNumber} BETWEEN 0 AND 999999`,
    ),
  ],
);
