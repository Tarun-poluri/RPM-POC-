CREATE TABLE "rpm_engine_alarms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"last_tick_at" timestamp with time zone,
	"raised_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT 'test_mode' NOT NULL,
	CONSTRAINT "rpm_engine_alarms_one_per_gap" UNIQUE NULLS NOT DISTINCT("last_tick_at")
);
--> statement-breakpoint
ALTER TABLE "rpm_engine_alarms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "engine_alarms_platform_read" ON "rpm_engine_alarms" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.staff_role()) = 'platform_admin');