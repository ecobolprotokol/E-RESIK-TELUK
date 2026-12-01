CREATE TYPE "public"."bill_status" AS ENUM('draf', 'terbit', 'sebagian', 'lunas', 'dibatalkan');--> statement-breakpoint
CREATE TABLE "bill_number_counters" (
	"year" smallint PRIMARY KEY NOT NULL,
	"last_number" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "bill_number_counters_year_check" CHECK ("bill_number_counters"."year" BETWEEN 1 AND 9999),
	CONSTRAINT "bill_number_counters_last_number_check" CHECK ("bill_number_counters"."last_number" BETWEEN 0 AND 999999)
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_number" text,
	"customer_id" text NOT NULL,
	"tariff_id" uuid NOT NULL,
	"region_id" text NOT NULL,
	"category_id" text NOT NULL,
	"customer_code" text NOT NULL,
	"customer_name" text NOT NULL,
	"customer_address" text NOT NULL,
	"region_name" text NOT NULL,
	"category_name" text NOT NULL,
	"period" date NOT NULL,
	"due_date" date NOT NULL,
	"amount_rupiah" integer NOT NULL,
	"late_fee_rupiah" integer DEFAULT 0 NOT NULL,
	"paid_rupiah" integer DEFAULT 0 NOT NULL,
	"status" "bill_status" DEFAULT 'draf' NOT NULL,
	"issued_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bills_document_number_format_check" CHECK ("bills"."document_number" IS NULL OR "bills"."document_number" ~ '^TAG-[0-9]{4}-[0-9]{6}$'),
	CONSTRAINT "bills_period_first_day_check" CHECK (EXTRACT(DAY FROM "bills"."period") = 1),
	CONSTRAINT "bills_amount_positive_check" CHECK ("bills"."amount_rupiah" > 0 AND "bills"."late_fee_rupiah" >= 0 AND "bills"."paid_rupiah" >= 0),
	CONSTRAINT "bills_paid_amount_check" CHECK ("bills"."paid_rupiah" <= "bills"."amount_rupiah" + "bills"."late_fee_rupiah"),
	CONSTRAINT "bills_issue_state_check" CHECK (("bills"."status" = 'draf' AND "bills"."document_number" IS NULL AND "bills"."issued_at" IS NULL AND "bills"."paid_rupiah" = 0) OR ("bills"."status" <> 'draf' AND "bills"."document_number" IS NOT NULL AND "bills"."issued_at" IS NOT NULL)),
	CONSTRAINT "bills_payment_state_check" CHECK (("bills"."status" IN ('draf', 'terbit', 'dibatalkan') AND "bills"."paid_rupiah" = 0) OR ("bills"."status" = 'sebagian' AND "bills"."paid_rupiah" > 0 AND "bills"."paid_rupiah" < "bills"."amount_rupiah" + "bills"."late_fee_rupiah") OR ("bills"."status" = 'lunas' AND "bills"."paid_rupiah" = "bills"."amount_rupiah" + "bills"."late_fee_rupiah"))
);
--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_tariff_id_tariffs_id_fk" FOREIGN KEY ("tariff_id") REFERENCES "public"."tariffs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_category_id_customer_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."customer_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bills_document_number_unique" ON "bills" USING btree ("document_number");--> statement-breakpoint
CREATE UNIQUE INDEX "bills_customer_period_unique" ON "bills" USING btree ("customer_id","period");--> statement-breakpoint
CREATE INDEX "bills_region_period_idx" ON "bills" USING btree ("region_id","period");--> statement-breakpoint
CREATE INDEX "bills_status_due_date_idx" ON "bills" USING btree ("status","due_date");--> statement-breakpoint
CREATE FUNCTION bills_prevent_history_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Issued bills cannot be deleted';
  END IF;

  IF ROW(
    OLD.document_number,
    OLD.customer_id,
    OLD.tariff_id,
    OLD.region_id,
    OLD.category_id,
    OLD.customer_code,
    OLD.customer_name,
    OLD.customer_address,
    OLD.region_name,
    OLD.category_name,
    OLD.period,
    OLD.due_date,
    OLD.amount_rupiah,
    OLD.created_at
  ) IS DISTINCT FROM ROW(
    NEW.document_number,
    NEW.customer_id,
    NEW.tariff_id,
    NEW.region_id,
    NEW.category_id,
    NEW.customer_code,
    NEW.customer_name,
    NEW.customer_address,
    NEW.region_name,
    NEW.category_name,
    NEW.period,
    NEW.due_date,
    NEW.amount_rupiah,
    NEW.created_at
  ) THEN
    RAISE EXCEPTION 'Issued bill history cannot be changed';
  END IF;

  IF OLD.paid_rupiah > 0 AND NEW.status = 'dibatalkan' THEN
    RAISE EXCEPTION 'A bill with payments cannot be cancelled';
  END IF;

  IF OLD.status = 'dibatalkan' AND NEW.status <> 'dibatalkan' THEN
    RAISE EXCEPTION 'A cancelled bill cannot be reactivated';
  END IF;

  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER bills_prevent_history_mutation_trigger
  BEFORE UPDATE OR DELETE ON "bills"
  FOR EACH ROW EXECUTE FUNCTION bills_prevent_history_mutation();