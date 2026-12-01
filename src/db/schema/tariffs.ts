import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authUser } from "./auth";
import { customerCategories } from "./categories";
import { regions } from "./regions";

export const tariffStatuses = ["diusulkan", "disetujui", "ditolak"] as const;
export const tariffStatusEnum = pgEnum("tariff_status", tariffStatuses);

export const tariffs = pgTable(
  "tariffs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: text("category_id")
      .notNull()
      .references(() => customerCategories.id, { onDelete: "restrict" }),
    regionId: text("region_id").references(() => regions.id, {
      onDelete: "restrict",
    }),
    amountRupiah: integer("amount_rupiah").notNull(),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    legalBasis: text("legal_basis").notNull(),
    status: tariffStatusEnum("status").notNull().default("diusulkan"),
    proposedBy: text("proposed_by")
      .notNull()
      .references(() => authUser.id, { onDelete: "restrict" }),
    proposedAt: timestamp("proposed_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    decidedBy: text("decided_by").references(() => authUser.id, {
      onDelete: "restrict",
    }),
    decisionReason: text("decision_reason"),
    decidedAt: timestamp("decided_at", {
      withTimezone: true,
      mode: "date",
    }),
  },
  (table) => [
    index("tariffs_category_id_idx").on(table.categoryId),
    index("tariffs_region_id_idx").on(table.regionId),
    index("tariffs_status_effective_from_idx").on(
      table.status,
      table.effectiveFrom,
    ),
    uniqueIndex("tariffs_general_effective_unique")
      .on(table.categoryId, table.effectiveFrom)
      .where(sql`${table.regionId} IS NULL AND ${table.status} <> 'ditolak'`),
    uniqueIndex("tariffs_region_effective_unique")
      .on(table.categoryId, table.regionId, table.effectiveFrom)
      .where(
        sql`${table.regionId} IS NOT NULL AND ${table.status} <> 'ditolak'`,
      ),
    check("tariffs_amount_positive_check", sql`${table.amountRupiah} > 0`),
    check(
      "tariffs_legal_basis_nonempty_check",
      sql`length(trim(${table.legalBasis})) > 0`,
    ),
    check(
      "tariffs_decision_fields_check",
      sql`(${table.status} = 'diusulkan' AND ${table.decidedBy} IS NULL AND ${table.decisionReason} IS NULL AND ${table.decidedAt} IS NULL) OR (${table.status} IN ('disetujui', 'ditolak') AND ${table.decidedBy} IS NOT NULL AND ${table.decisionReason} IS NOT NULL AND length(trim(${table.decisionReason})) > 0 AND ${table.decidedAt} IS NOT NULL)`,
    ),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipientId: text("recipient_id")
      .notNull()
      .references(() => authUser.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    message: text("message").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true, mode: "date" }),
  },
  (table) => [
    index("notifications_recipient_created_idx").on(
      table.recipientId,
      table.createdAt,
    ),
    index("notifications_recipient_read_idx").on(
      table.recipientId,
      table.readAt,
    ),
  ],
);
