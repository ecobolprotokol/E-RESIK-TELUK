CREATE TYPE "public"."tariff_status" AS ENUM('diusulkan', 'disetujui', 'ditolak');--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient_id" text NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "tariffs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" text NOT NULL,
	"region_id" text,
	"amount_rupiah" integer NOT NULL,
	"effective_from" date NOT NULL,
	"legal_basis" text NOT NULL,
	"status" "tariff_status" DEFAULT 'diusulkan' NOT NULL,
	"proposed_by" text NOT NULL,
	"proposed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by" text,
	"decision_reason" text,
	"decided_at" timestamp with time zone,
	CONSTRAINT "tariffs_amount_positive_check" CHECK ("tariffs"."amount_rupiah" > 0),
	CONSTRAINT "tariffs_legal_basis_nonempty_check" CHECK (length(trim("tariffs"."legal_basis")) > 0),
	CONSTRAINT "tariffs_decision_fields_check" CHECK (("tariffs"."status" = 'diusulkan' AND "tariffs"."decided_by" IS NULL AND "tariffs"."decision_reason" IS NULL AND "tariffs"."decided_at" IS NULL) OR ("tariffs"."status" IN ('disetujui', 'ditolak') AND "tariffs"."decided_by" IS NOT NULL AND "tariffs"."decision_reason" IS NOT NULL AND length(trim("tariffs"."decision_reason")) > 0 AND "tariffs"."decided_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_user_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tariffs" ADD CONSTRAINT "tariffs_category_id_customer_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."customer_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tariffs" ADD CONSTRAINT "tariffs_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tariffs" ADD CONSTRAINT "tariffs_proposed_by_user_id_fk" FOREIGN KEY ("proposed_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tariffs" ADD CONSTRAINT "tariffs_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifications_recipient_created_idx" ON "notifications" USING btree ("recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_recipient_read_idx" ON "notifications" USING btree ("recipient_id","read_at");--> statement-breakpoint
CREATE INDEX "tariffs_category_id_idx" ON "tariffs" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "tariffs_region_id_idx" ON "tariffs" USING btree ("region_id");--> statement-breakpoint
CREATE INDEX "tariffs_status_effective_from_idx" ON "tariffs" USING btree ("status","effective_from");--> statement-breakpoint
CREATE UNIQUE INDEX "tariffs_general_effective_unique" ON "tariffs" USING btree ("category_id","effective_from") WHERE "tariffs"."region_id" IS NULL AND "tariffs"."status" <> 'ditolak';--> statement-breakpoint
CREATE UNIQUE INDEX "tariffs_region_effective_unique" ON "tariffs" USING btree ("category_id","region_id","effective_from") WHERE "tariffs"."region_id" IS NOT NULL AND "tariffs"."status" <> 'ditolak';--> statement-breakpoint
CREATE FUNCTION prevent_tariff_history_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'DELETE' THEN
		RAISE EXCEPTION 'Tariff history cannot be deleted' USING ERRCODE = '55000';
	END IF;

	IF OLD.status <> 'diusulkan'
		OR NEW.status NOT IN ('disetujui', 'ditolak')
		OR NEW.id IS DISTINCT FROM OLD.id
		OR NEW.category_id IS DISTINCT FROM OLD.category_id
		OR NEW.region_id IS DISTINCT FROM OLD.region_id
		OR NEW.amount_rupiah IS DISTINCT FROM OLD.amount_rupiah
		OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
		OR NEW.legal_basis IS DISTINCT FROM OLD.legal_basis
		OR NEW.proposed_by IS DISTINCT FROM OLD.proposed_by
		OR NEW.proposed_at IS DISTINCT FROM OLD.proposed_at
	THEN
		RAISE EXCEPTION 'Tariff proposals may only receive one final decision' USING ERRCODE = '55000';
	END IF;

	RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER tariffs_prevent_history_mutation
	BEFORE UPDATE OR DELETE ON tariffs
	FOR EACH ROW EXECUTE FUNCTION prevent_tariff_history_mutation();