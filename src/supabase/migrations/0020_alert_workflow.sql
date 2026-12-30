ALTER TABLE "rpm_alerts" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD COLUMN "acknowledged_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD COLUMN "resolved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD COLUMN "resolve_note" text;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD CONSTRAINT "rpm_alerts_owner_id_rpm_staff_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."rpm_staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rpm_alerts" ADD CONSTRAINT "rpm_alerts_outcome" CHECK ("rpm_alerts"."outcome" IN ('called_no_action', 'self_management', 'clinic_visit', 'emergency_care', 'false_alarm', 'unreachable'));