ALTER TABLE "rpm_family_members" ALTER COLUMN "phone" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "rpm_patients" ALTER COLUMN "phone" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "rpm_care_teams" ADD COLUMN "clinic_email" text;--> statement-breakpoint
ALTER TABLE "rpm_family_members" ADD COLUMN "email" text;--> statement-breakpoint
CREATE UNIQUE INDEX "rpm_patients_email_unique" ON "rpm_patients" USING btree (lower("email")) WHERE "rpm_patients"."email" <> '';