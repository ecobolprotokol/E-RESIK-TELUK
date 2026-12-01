CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"before_value" jsonb,
	"after_value" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_settings" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"municipality_name" text DEFAULT 'Kelurahan Teluk' NOT NULL,
	"municipality_address" text,
	"due_day" smallint DEFAULT 10 NOT NULL,
	"late_fee_enabled" boolean DEFAULT false NOT NULL,
	"late_fee_maximum_rupiah" bigint,
	"bank_account_number" text,
	"cancellation_approval_threshold_rupiah" bigint DEFAULT 500000 NOT NULL,
	"document_signer" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_settings_singleton_check" CHECK ("app_settings"."id" = 1),
	CONSTRAINT "app_settings_due_day_check" CHECK ("app_settings"."due_day" BETWEEN 1 AND 31),
	CONSTRAINT "app_settings_late_fee_maximum_check" CHECK ("app_settings"."late_fee_maximum_rupiah" IS NULL OR "app_settings"."late_fee_maximum_rupiah" >= 0),
	CONSTRAINT "app_settings_late_fee_requires_maximum_check" CHECK (NOT "app_settings"."late_fee_enabled" OR "app_settings"."late_fee_maximum_rupiah" IS NOT NULL),
	CONSTRAINT "app_settings_cancellation_threshold_check" CHECK ("app_settings"."cancellation_approval_threshold_rupiah" >= 0)
);
--> statement-breakpoint
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
INSERT INTO "app_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;--> statement-breakpoint
CREATE FUNCTION audit_logs_reject_mutation() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	RAISE EXCEPTION 'audit_logs are append-only' USING ERRCODE = '55000';
END;
$$;--> statement-breakpoint
CREATE TRIGGER audit_logs_no_update_or_delete
BEFORE UPDATE OR DELETE ON "audit_logs"
FOR EACH ROW EXECUTE FUNCTION audit_logs_reject_mutation();