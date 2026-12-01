import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  pgEnum,
  pgTable,
  pgSequence,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { customerStatuses } from "@/lib/customer-statuses";
import { authUser } from "./auth";
import { customerCategories } from "./categories";
import { regions } from "./regions";

export const customerStatusEnum = pgEnum("customer_status", customerStatuses);
export const customerCodeSequence = pgSequence("customer_code_sequence", {
  startWith: 1,
  minValue: 1,
  maxValue: 999999,
});

export const customers = pgTable(
  "customers",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    nationalId: text("national_id"),
    phone: text("phone").notNull(),
    address: text("address").notNull(),
    regionId: text("region_id")
      .notNull()
      .references(() => regions.id, { onDelete: "restrict" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => customerCategories.id, { onDelete: "restrict" }),
    serviceStartDate: date("service_start_date", { mode: "string" }).notNull(),
    status: customerStatusEnum("status").notNull().default("aktif"),
    serviceStoppedOn: date("service_stopped_on", { mode: "string" }),
    residentUserId: text("resident_user_id").references(() => authUser.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("customers_code_unique").on(table.code),
    uniqueIndex("customers_resident_user_id_unique").on(table.residentUserId),
    index("customers_region_id_idx").on(table.regionId),
    index("customers_category_id_idx").on(table.categoryId),
    index("customers_national_id_idx").on(table.nationalId),
    check(
      "customers_code_format_check",
      sql`${table.code} ~ '^PLG-[A-Z0-9]+-[0-9]{6}$'`,
    ),
    check(
      "customers_name_nonempty_check",
      sql`length(trim(${table.name})) > 0`,
    ),
    check(
      "customers_national_id_format_check",
      sql`${table.nationalId} IS NULL OR ${table.nationalId} ~ '^[0-9]{16}$'`,
    ),
    check(
      "customers_phone_nonempty_check",
      sql`length(trim(${table.phone})) > 0`,
    ),
    check(
      "customers_address_nonempty_check",
      sql`length(trim(${table.address})) > 0`,
    ),
    check(
      "customers_service_status_dates_check",
      sql`(${table.status} = 'aktif' AND ${table.serviceStoppedOn} IS NULL) OR (${table.status} <> 'aktif' AND ${table.serviceStoppedOn} IS NOT NULL AND ${table.serviceStoppedOn} >= ${table.serviceStartDate})`,
    ),
  ],
);
