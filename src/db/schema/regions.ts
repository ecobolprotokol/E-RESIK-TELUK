import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { regionLevels } from "@/lib/region-levels";

export const regionLevelEnum = pgEnum("region_level", regionLevels);

export const regions = pgTable(
  "regions",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    level: regionLevelEnum("level").notNull(),
    parentId: text("parent_id").references((): AnyPgColumn => regions.id, {
      onDelete: "restrict",
    }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("regions_code_unique").on(table.code),
    index("regions_parent_id_idx").on(table.parentId),
    check(
      "regions_code_format_check",
      sql`${table.code} = upper(${table.code}) AND ${table.code} ~ '^[A-Z0-9]+$'`,
    ),
    check("regions_name_nonempty_check", sql`length(trim(${table.name})) > 0`),
    check(
      "regions_parent_presence_check",
      sql`(${table.level} = 'rw' AND ${table.parentId} IS NULL) OR (${table.level} <> 'rw' AND ${table.parentId} IS NOT NULL)`,
    ),
  ],
);
