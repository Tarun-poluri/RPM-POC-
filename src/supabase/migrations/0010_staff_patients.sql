CREATE TABLE "rpm_onboarding_items" (
	"patient_id" uuid NOT NULL,
	"item" text NOT NULL,
	"done" boolean NOT NULL,
	"ticked_by" uuid NOT NULL,
	"ticked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_onboarding_items_patient_id_item_pk" PRIMARY KEY("patient_id","item")
);
--> statement-breakpoint
ALTER TABLE "rpm_onboarding_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"patient_code" text NOT NULL,
	"channel" text NOT NULL,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	"status" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_outbox_status" CHECK ("rpm_outbox"."status" IN ('queued', 'sent', 'failed', 'test_mode'))
);
--> statement-breakpoint
ALTER TABLE "rpm_outbox" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_patients" ADD COLUMN "doctor_id" uuid;--> statement-breakpoint
ALTER TABLE "rpm_patients" ADD COLUMN "is_simulated" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "rpm_patients" ADD COLUMN "watch_loan" text;--> statement-breakpoint
ALTER TABLE "rpm_patients" ADD COLUMN "onboarded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rpm_onboarding_items" ADD CONSTRAINT "rpm_onboarding_items_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_onboarding_items" ADD CONSTRAINT "rpm_onboarding_items_ticked_by_rpm_staff_id_fk" FOREIGN KEY ("ticked_by") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_outbox" ADD CONSTRAINT "rpm_outbox_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rpm_outbox_patient_id_index" ON "rpm_outbox" USING btree ("patient_id");--> statement-breakpoint
ALTER TABLE "rpm_patients" ADD CONSTRAINT "rpm_patients_doctor_id_rpm_staff_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "onboarding_items_staff_read" ON "rpm_onboarding_items" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_onboarding_items"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "outbox_staff_read" ON "rpm_outbox" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_outbox"."patient_id" IN (SELECT private.team_patient_ids()));