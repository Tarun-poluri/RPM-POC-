CREATE TYPE "public"."rpm_gender" AS ENUM('female', 'male', 'other', 'undisclosed');--> statement-breakpoint
CREATE TABLE "rpm_care_teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_care_teams_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "rpm_patients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" uuid,
	"care_team_id" uuid NOT NULL,
	"code" text NOT NULL,
	"phone" text NOT NULL,
	"full_name" text NOT NULL,
	"date_of_birth" date,
	"gender" "rpm_gender",
	"city" text,
	"email" text,
	"reminder_time" time DEFAULT '09:00' NOT NULL,
	"setup_completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rpm_patients_auth_user_id_unique" UNIQUE("auth_user_id"),
	CONSTRAINT "rpm_patients_code_unique" UNIQUE("code"),
	CONSTRAINT "rpm_patients_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
ALTER TABLE "rpm_patients" ADD CONSTRAINT "rpm_patients_care_team_id_rpm_care_teams_id_fk" FOREIGN KEY ("care_team_id") REFERENCES "public"."rpm_care_teams"("id") ON DELETE no action ON UPDATE no action;