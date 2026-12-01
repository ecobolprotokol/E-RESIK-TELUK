import { sql } from "drizzle-orm";
import {
  check,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const customerCategories = pgTable(
  "customer_categories",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("customer_categories_name_unique").on(
      sql`lower(${table.name})`,
    ),
    check(
      "customer_categories_name_nonempty_check",
      sql`length(trim(${table.name})) > 0`,
    ),
  ],
);
