CREATE TYPE "public"."customer_status" AS ENUM('aktif', 'nonaktif', 'pindah');--> statement-breakpoint
CREATE SEQUENCE "public"."customer_code_sequence" INCREMENT BY 1 MINVALUE 1 MAXVALUE 999999 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "customers" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"national_id" text,
	"phone" text NOT NULL,
	"address" text NOT NULL,
	"region_id" text NOT NULL,
	"category_id" text NOT NULL,
	"service_start_date" date NOT NULL,
	"status" "customer_status" DEFAULT 'aktif' NOT NULL,
	"service_stopped_on" date,
	"resident_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_code_format_check" CHECK ("customers"."code" ~ '^PLG-[A-Z0-9]+-[0-9]{6}$'),
	CONSTRAINT "customers_name_nonempty_check" CHECK (length(trim("customers"."name")) > 0),
	CONSTRAINT "customers_national_id_format_check" CHECK ("customers"."national_id" IS NULL OR "customers"."national_id" ~ '^[0-9]{16}$'),
	CONSTRAINT "customers_phone_nonempty_check" CHECK (length(trim("customers"."phone")) > 0),
	CONSTRAINT "customers_address_nonempty_check" CHECK (length(trim("customers"."address")) > 0),
	CONSTRAINT "customers_service_status_dates_check" CHECK (("customers"."status" = 'aktif' AND "customers"."service_stopped_on" IS NULL) OR ("customers"."status" <> 'aktif' AND "customers"."service_stopped_on" IS NOT NULL AND "customers"."service_stopped_on" >= "customers"."service_start_date"))
);
--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_category_id_customer_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."customer_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_resident_user_id_user_id_fk" FOREIGN KEY ("resident_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "customers_code_unique" ON "customers" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_resident_user_id_unique" ON "customers" USING btree ("resident_user_id");--> statement-breakpoint
CREATE INDEX "customers_region_id_idx" ON "customers" USING btree ("region_id");--> statement-breakpoint
CREATE INDEX "customers_category_id_idx" ON "customers" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "customers_national_id_idx" ON "customers" USING btree ("national_id");