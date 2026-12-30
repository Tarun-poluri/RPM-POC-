CREATE TABLE "rpm_starting_baselines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"measure" text NOT NULL,
	"value" numeric NOT NULL,
	"reason" text NOT NULL,
	"set_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_starting_baselines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_threshold_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"rule" text NOT NULL,
	"limit_value" numeric,
	"days" smallint,
	"reason" text NOT NULL,
	"changed_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_threshold_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_patient_thresholds" ALTER COLUMN "days" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "rpm_starting_baselines" ADD CONSTRAINT "rpm_starting_baselines_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_starting_baselines" ADD CONSTRAINT "rpm_starting_baselines_set_by_rpm_staff_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_threshold_changes" ADD CONSTRAINT "rpm_threshold_changes_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_threshold_changes" ADD CONSTRAINT "rpm_threshold_changes_changed_by_rpm_staff_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rpm_starting_baselines_patient_id_measure_index" ON "rpm_starting_baselines" USING btree ("patient_id","measure");--> statement-breakpoint
CREATE INDEX "rpm_threshold_changes_patient_id_created_at_index" ON "rpm_threshold_changes" USING btree ("patient_id","created_at");--> statement-breakpoint
ALTER TABLE "rpm_patient_thresholds" ADD CONSTRAINT "rpm_patient_thresholds_days_needed" CHECK ("rpm_patient_thresholds"."rule" = 'critical_spo2' OR "rpm_patient_thresholds"."days" IS NOT NULL);--> statement-breakpoint
CREATE POLICY "starting_baselines_staff_read" ON "rpm_starting_baselines" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_starting_baselines"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "threshold_changes_staff_read" ON "rpm_threshold_changes" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_threshold_changes"."patient_id" IN (SELECT private.team_patient_ids()));