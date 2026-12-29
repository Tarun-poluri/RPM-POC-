CREATE TYPE "public"."rpm_breathing" AS ENUM('same', 'worse', 'much_worse');--> statement-breakpoint
CREATE TYPE "public"."rpm_consent_kind" AS ENUM('monitoring', 'care_team_sharing');--> statement-breakpoint
CREATE TABLE "rpm_checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"breathing" "rpm_breathing" NOT NULL,
	"phlegm_changed" boolean NOT NULL,
	"inhaler_more" boolean NOT NULL,
	"fever" boolean NOT NULL,
	"spo2" smallint,
	"by_family" boolean DEFAULT false NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rpm_consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"kind" "rpm_consent_kind" NOT NULL,
	"notice_version" text NOT NULL,
	"given_at" timestamp with time zone DEFAULT now() NOT NULL,
	"withdrawn_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "rpm_family_members" (
	"patient_id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"relationship" text NOT NULL,
	"phone" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rpm_health_profiles" (
	"patient_id" uuid PRIMARY KEY NOT NULL,
	"breathlessness" smallint NOT NULL,
	"conditions" text[] DEFAULT '{}' NOT NULL,
	"oxygen" text NOT NULL,
	"smoking" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rpm_medicines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"name" text NOT NULL,
	"schedule" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rpm_watch_daily" (
	"patient_id" uuid NOT NULL,
	"day" date NOT NULL,
	"resting_hr" smallint,
	"spo2_overnight" smallint,
	"breathing_rate" smallint,
	"sleep_minutes" smallint,
	"steps" integer,
	CONSTRAINT "rpm_watch_daily_patient_id_day_pk" PRIMARY KEY("patient_id","day")
);
--> statement-breakpoint
CREATE TABLE "rpm_watch_links" (
	"patient_id" uuid PRIMARY KEY NOT NULL,
	"linked" boolean DEFAULT false NOT NULL,
	"linked_at" timestamp with time zone,
	"unlinked_at" timestamp with time zone,
	"last_synced_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "rpm_care_teams" ADD COLUMN "clinic_name" text;--> statement-breakpoint
ALTER TABLE "rpm_care_teams" ADD COLUMN "clinic_phone" text;--> statement-breakpoint
ALTER TABLE "rpm_checkins" ADD CONSTRAINT "rpm_checkins_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_consents" ADD CONSTRAINT "rpm_consents_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_family_members" ADD CONSTRAINT "rpm_family_members_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_health_profiles" ADD CONSTRAINT "rpm_health_profiles_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_medicines" ADD CONSTRAINT "rpm_medicines_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_watch_daily" ADD CONSTRAINT "rpm_watch_daily_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_watch_links" ADD CONSTRAINT "rpm_watch_links_patient_id_rpm_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."rpm_patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rpm_checkins_patient_id_created_at_index" ON "rpm_checkins" USING btree ("patient_id","created_at");--> statement-breakpoint
CREATE INDEX "rpm_consents_patient_id_index" ON "rpm_consents" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "rpm_medicines_patient_id_index" ON "rpm_medicines" USING btree ("patient_id");