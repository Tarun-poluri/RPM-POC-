CREATE TYPE "public"."rpm_alert_level" AS ENUM('review', 'urgent');--> statement-breakpoint
CREATE TYPE "public"."rpm_alert_status" AS ENUM('open', 'acknowledged', 'resolved');--> statement-breakpoint
CREATE TABLE "rpm_alert_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alert_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"level" "rpm_alert_level" NOT NULL,
	"details" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_alert_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"rule" text NOT NULL,
	"level" "rpm_alert_level" NOT NULL,
	"status" "rpm_alert_status" DEFAULT 'open' NOT NULL,
	"threshold_version" integer NOT NULL,
	"threshold_source" text NOT NULL,
	"details" jsonb NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"window_end" timestamp with time zone NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_alerts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_heartbeats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_heartbeats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_patient_thresholds" (
	"patient_id" uuid NOT NULL,
	"rule" text NOT NULL,
	"limit_value" numeric NOT NULL,
	"days" smallint NOT NULL,
	"reason" text NOT NULL,
	"set_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_patient_thresholds_patient_id_rule_pk" PRIMARY KEY("patient_id","rule"),
	CONSTRAINT "rpm_patient_thresholds_days" CHECK ("rpm_patient_thresholds"."days" >= 2)
);
--> statement-breakpoint
ALTER TABLE "rpm_patient_thresholds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"since" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "rpm_tasks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_threshold_versions" (
	"version" integer PRIMARY KEY NOT NULL,
	"rules" jsonb NOT NULL,
	"is_signed_off" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_threshold_versions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_checkins" ADD COLUMN "urgent_reasons" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "rpm_alert_events" ADD CONSTRAINT "rpm_alert_events_alert_id_rpm_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."rpm_alerts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_alert_events" ADD CONSTRAINT "rpm_alert_events_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD CONSTRAINT "rpm_alerts_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD CONSTRAINT "rpm_alerts_threshold_version_rpm_threshold_versions_version_fk" FOREIGN KEY ("threshold_version") REFERENCES "public"."rpm_threshold_versions"("version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_patient_thresholds" ADD CONSTRAINT "rpm_patient_thresholds_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_patient_thresholds" ADD CONSTRAINT "rpm_patient_thresholds_set_by_rpm_staff_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_tasks" ADD CONSTRAINT "rpm_tasks_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rpm_alert_events_alert_id_index" ON "rpm_alert_events" USING btree ("alert_id");--> statement-breakpoint
CREATE INDEX "rpm_alerts_patient_id_index" ON "rpm_alerts" USING btree ("patient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "rpm_alerts_one_open" ON "rpm_alerts" USING btree ("patient_id","rule") WHERE "rpm_alerts"."status" <> 'resolved';--> statement-breakpoint
CREATE INDEX "rpm_heartbeats_ticked_at_index" ON "rpm_heartbeats" USING btree ("ticked_at");--> statement-breakpoint
CREATE UNIQUE INDEX "rpm_tasks_one_per_gap" ON "rpm_tasks" USING btree ("patient_id","kind","since");--> statement-breakpoint
CREATE UNIQUE INDEX "rpm_tasks_one_open" ON "rpm_tasks" USING btree ("patient_id","kind") WHERE "rpm_tasks"."closed_at" IS NULL;--> statement-breakpoint
CREATE POLICY "alert_events_staff_read" ON "rpm_alert_events" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_alert_events"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "alerts_staff_read" ON "rpm_alerts" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_alerts"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "heartbeats_platform_read" ON "rpm_heartbeats" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.staff_role()) = 'platform_admin');--> statement-breakpoint
CREATE POLICY "patient_thresholds_staff_read" ON "rpm_patient_thresholds" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_patient_thresholds"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "tasks_staff_read" ON "rpm_tasks" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_tasks"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "threshold_versions_staff_read" ON "rpm_threshold_versions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.clinical_team_id()) IS NOT NULL);