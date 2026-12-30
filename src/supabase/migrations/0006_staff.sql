CREATE TYPE "public"."rpm_staff_role" AS ENUM('nurse', 'doctor', 'clinic_admin', 'platform_admin');--> statement-breakpoint
CREATE TYPE "public"."rpm_staff_status" AS ENUM('invited', 'active', 'deactivated');--> statement-breakpoint
CREATE TABLE "rpm_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"staff_id" uuid NOT NULL,
	"staff_name" text NOT NULL,
	"staff_role" "rpm_staff_role" NOT NULL,
	"action" text NOT NULL,
	"patient_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rpm_staff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" uuid,
	"role" "rpm_staff_role" NOT NULL,
	"care_team_id" uuid,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"mobile" text,
	"status" "rpm_staff_status" DEFAULT 'invited' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_staff_auth_user_id_unique" UNIQUE("auth_user_id"),
	CONSTRAINT "rpm_staff_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "rpm_staff_security" (
	"staff_id" uuid PRIMARY KEY NOT NULL,
	"totp_factor_id" uuid,
	"last_code" text,
	"last_code_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "rpm_staff_sessions" (
	"session_id" uuid PRIMARY KEY NOT NULL,
	"staff_id" uuid NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rpm_care_teams" ADD COLUMN "is_demo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "rpm_audit_log" ADD CONSTRAINT "rpm_audit_log_staff_id_rpm_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_staff" ADD CONSTRAINT "rpm_staff_care_team_id_rpm_care_teams_id_fk" FOREIGN KEY ("care_team_id") REFERENCES "public"."rpm_care_teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_staff_security" ADD CONSTRAINT "rpm_staff_security_staff_id_rpm_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."rpm_staff"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_staff_sessions" ADD CONSTRAINT "rpm_staff_sessions_staff_id_rpm_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."rpm_staff"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rpm_audit_log_created_at_index" ON "rpm_audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "rpm_audit_log_patient_code_index" ON "rpm_audit_log" USING btree ("patient_code");--> statement-breakpoint
CREATE INDEX "rpm_staff_care_team_id_index" ON "rpm_staff" USING btree ("care_team_id");