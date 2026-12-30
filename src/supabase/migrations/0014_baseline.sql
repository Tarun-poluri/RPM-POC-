CREATE TABLE "rpm_baseline_exclusions" (
	"patient_id" uuid NOT NULL,
	"day" date NOT NULL,
	"reason" text NOT NULL,
	"excluded_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_baseline_exclusions_patient_id_day_pk" PRIMARY KEY("patient_id","day")
);
--> statement-breakpoint
ALTER TABLE "rpm_baseline_exclusions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_baselines" (
	"patient_id" uuid NOT NULL,
	"measure" text NOT NULL,
	"median" numeric NOT NULL,
	"spread" numeric NOT NULL,
	"low" numeric NOT NULL,
	"high" numeric NOT NULL,
	"source_days" date[] NOT NULL,
	"frozen_since" date,
	"threshold_version" integer NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_baselines_patient_id_measure_pk" PRIMARY KEY("patient_id","measure")
);
--> statement-breakpoint
ALTER TABLE "rpm_baselines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD COLUMN "first_window_start" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD COLUMN "outcome" text;--> statement-breakpoint
ALTER TABLE "rpm_baseline_exclusions" ADD CONSTRAINT "rpm_baseline_exclusions_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_baseline_exclusions" ADD CONSTRAINT "rpm_baseline_exclusions_excluded_by_rpm_staff_id_fk" FOREIGN KEY ("excluded_by") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_baselines" ADD CONSTRAINT "rpm_baselines_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_baselines" ADD CONSTRAINT "rpm_baselines_threshold_version_rpm_threshold_versions_version_fk" FOREIGN KEY ("threshold_version") REFERENCES "public"."rpm_threshold_versions"("version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "baseline_exclusions_staff_read" ON "rpm_baseline_exclusions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_baseline_exclusions"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "baselines_staff_read" ON "rpm_baselines" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_baselines"."patient_id" IN (SELECT private.team_patient_ids()));