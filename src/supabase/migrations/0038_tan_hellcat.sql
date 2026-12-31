CREATE TABLE "rpm_clinic_settings" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"working_days" smallint[] NOT NULL,
	"working_starts" time NOT NULL,
	"working_ends" time NOT NULL,
	"review_doctor_at" time NOT NULL,
	"urgent_doctor_minutes" integer NOT NULL,
	"urgent_on_call_minutes" integer NOT NULL,
	"demo_urgent_doctor_minutes" integer NOT NULL,
	"demo_urgent_on_call_minutes" integer NOT NULL,
	"urgent_reminder_minutes" integer NOT NULL,
	"sync_nudge_hours" integer NOT NULL,
	"on_call_day_starts" time NOT NULL,
	"ack_target_minutes" integer NOT NULL,
	"ack_target_percent" integer NOT NULL,
	"false_alarm_target_percent" integer NOT NULL,
	CONSTRAINT "rpm_clinic_settings_one_row" CHECK ("rpm_clinic_settings"."id"),
	CONSTRAINT "rpm_clinic_settings_days" CHECK (cardinality("rpm_clinic_settings"."working_days") > 0 AND "rpm_clinic_settings"."working_days" <@ ARRAY[1,2,3,4,5,6,7]::smallint[]),
	CONSTRAINT "rpm_clinic_settings_hours" CHECK ("rpm_clinic_settings"."working_ends" > "rpm_clinic_settings"."working_starts"),
	CONSTRAINT "rpm_clinic_settings_steps" CHECK ("rpm_clinic_settings"."urgent_doctor_minutes" > 0 AND "rpm_clinic_settings"."urgent_on_call_minutes" > "rpm_clinic_settings"."urgent_doctor_minutes" AND "rpm_clinic_settings"."demo_urgent_doctor_minutes" > 0 AND "rpm_clinic_settings"."demo_urgent_on_call_minutes" > "rpm_clinic_settings"."demo_urgent_doctor_minutes")
);
--> statement-breakpoint
ALTER TABLE "rpm_clinic_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_lookup_options" (
	"list" text NOT NULL,
	"value" text NOT NULL,
	"label" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"sort_order" smallint NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_exclusive" boolean DEFAULT false NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	CONSTRAINT "rpm_lookup_options_list_value_pk" PRIMARY KEY("list","value")
);
--> statement-breakpoint
ALTER TABLE "rpm_lookup_options" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "baselines_read_own" ON "rpm_baselines" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_baselines"."patient_id" = (SELECT private.my_patient_id()));--> statement-breakpoint
CREATE POLICY "clinic_settings_read" ON "rpm_clinic_settings" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "lookup_options_read" ON "rpm_lookup_options" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);