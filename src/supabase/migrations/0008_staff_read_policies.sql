ALTER TABLE "rpm_audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_staff" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "audit_log_admin_read" ON "rpm_audit_log" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.staff_role()) = 'clinic_admin');--> statement-breakpoint
CREATE POLICY "care_teams_staff_read" ON "rpm_care_teams" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_care_teams"."id" = (SELECT private.clinical_team_id()) OR (SELECT private.staff_role()) = 'clinic_admin');--> statement-breakpoint
CREATE POLICY "checkins_staff_read" ON "rpm_checkins" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_checkins"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "consents_staff_read" ON "rpm_consents" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_consents"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "family_members_staff_read" ON "rpm_family_members" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_family_members"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "health_profiles_staff_read" ON "rpm_health_profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_health_profiles"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "medicines_staff_read" ON "rpm_medicines" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_medicines"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "patients_staff_read" ON "rpm_patients" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_patients"."care_team_id" = (SELECT private.clinical_team_id()));--> statement-breakpoint
CREATE POLICY "staff_read_self" ON "rpm_staff" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_staff"."auth_user_id" = (SELECT auth.uid()));--> statement-breakpoint
CREATE POLICY "staff_read_team" ON "rpm_staff" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_staff"."care_team_id" = (SELECT private.clinical_team_id()));--> statement-breakpoint
CREATE POLICY "staff_read_admin" ON "rpm_staff" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((SELECT private.staff_role()) = 'clinic_admin');--> statement-breakpoint
CREATE POLICY "watch_daily_staff_read" ON "rpm_watch_daily" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_watch_daily"."patient_id" IN (SELECT private.team_patient_ids()));--> statement-breakpoint
CREATE POLICY "watch_links_staff_read" ON "rpm_watch_links" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_watch_links"."patient_id" IN (SELECT private.team_patient_ids()));