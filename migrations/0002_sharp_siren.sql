CREATE TYPE "public"."region_level" AS ENUM('rw', 'rt', 'blok');--> statement-breakpoint
CREATE TABLE "customer_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customer_categories_name_nonempty_check" CHECK (length(trim("customer_categories"."name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "regions" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"level" "region_level" NOT NULL,
	"parent_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "regions_code_format_check" CHECK ("regions"."code" = upper("regions"."code") AND "regions"."code" ~ '^[A-Z0-9]+$'),
	CONSTRAINT "regions_name_nonempty_check" CHECK (length(trim("regions"."name")) > 0),
	CONSTRAINT "regions_parent_presence_check" CHECK (("regions"."level" = 'rw' AND "regions"."parent_id" IS NULL) OR ("regions"."level" <> 'rw' AND "regions"."parent_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "regions" ADD CONSTRAINT "regions_parent_id_regions_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "customer_categories_name_unique" ON "customer_categories" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "regions_code_unique" ON "regions" USING btree ("code");--> statement-breakpoint
CREATE INDEX "regions_parent_id_idx" ON "regions" USING btree ("parent_id");--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action NOT VALID;