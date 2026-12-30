CREATE TABLE "rpm_scenario_results" (
	"run_id" uuid NOT NULL,
	"scenario" text NOT NULL,
	"name" text NOT NULL,
	"requirements" text[] NOT NULL,
	"rules" text[] NOT NULL,
	"expected" text NOT NULL,
	"passed" boolean NOT NULL,
	"failure" text,
	CONSTRAINT "rpm_scenario_results_run_id_scenario_pk" PRIMARY KEY("run_id","scenario")
);
--> statement-breakpoint
ALTER TABLE "rpm_scenario_results" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rpm_scenario_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone NOT NULL,
	"rule_version" text NOT NULL,
	"threshold_version" integer NOT NULL,
	"complete" boolean NOT NULL,
	"passed" integer NOT NULL,
	"failed" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_scenario_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_scenario_results" ADD CONSTRAINT "rpm_scenario_results_run_id_rpm_scenario_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."rpm_scenario_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_scenario_runs" ADD CONSTRAINT "rpm_scenario_runs_threshold_version_rpm_threshold_versions_version_fk" FOREIGN KEY ("threshold_version") REFERENCES "public"."rpm_threshold_versions"("version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rpm_scenario_runs_finished_at_index" ON "rpm_scenario_runs" USING btree ("finished_at");--> statement-breakpoint
CREATE POLICY "scenario_results_platform_read" ON "rpm_scenario_results" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.staff_role()) = 'platform_admin');--> statement-breakpoint
CREATE POLICY "scenario_runs_platform_read" ON "rpm_scenario_runs" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.staff_role()) = 'platform_admin');