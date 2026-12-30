CREATE TABLE "rpm_notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"staff_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"patient_code" text NOT NULL,
	"alert_id" uuid NOT NULL,
	"step" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "rpm_notifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_on_call_shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"staff_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_on_call_shifts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_public_holidays" (
	"day" date PRIMARY KEY NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_public_holidays" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD COLUMN "urgent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rpm_outbox" ADD COLUMN "alert_id" uuid;--> statement-breakpoint
ALTER TABLE "rpm_outbox" ADD COLUMN "recipient_staff_id" uuid;--> statement-breakpoint
ALTER TABLE "rpm_notifications" ADD CONSTRAINT "rpm_notifications_staff_id_rpm_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_notifications" ADD CONSTRAINT "rpm_notifications_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_notifications" ADD CONSTRAINT "rpm_notifications_alert_id_rpm_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."rpm_alerts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_on_call_shifts" ADD CONSTRAINT "rpm_on_call_shifts_staff_id_rpm_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "rpm_notifications_one_per_step" ON "rpm_notifications" USING btree ("alert_id","staff_id","step");--> statement-breakpoint
CREATE INDEX "rpm_notifications_staff_id_read_at_index" ON "rpm_notifications" USING btree ("staff_id","read_at");--> statement-breakpoint
ALTER TABLE "rpm_outbox" ADD CONSTRAINT "rpm_outbox_alert_id_rpm_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."rpm_alerts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_outbox" ADD CONSTRAINT "rpm_outbox_recipient_staff_id_rpm_staff_id_fk" FOREIGN KEY ("recipient_staff_id") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "notifications_read_own" ON "rpm_notifications" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_notifications"."staff_id" = (SELECT private.staff_id()));--> statement-breakpoint
CREATE POLICY "on_call_shifts_staff_read" ON "rpm_on_call_shifts" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.clinical_team_id()) IS NOT NULL OR (SELECT private.staff_role()) = 'clinic_admin');--> statement-breakpoint
CREATE POLICY "public_holidays_staff_read" ON "rpm_public_holidays" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.clinical_team_id()) IS NOT NULL OR (SELECT private.staff_role()) = 'clinic_admin');