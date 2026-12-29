-- These rules already exist from 0001 and 0003; schema.ts now owns them, so replace them.
ALTER TABLE "rpm_care_teams" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_checkins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_consents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_family_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_health_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_medicines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_patients" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_watch_daily" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_watch_links" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rpm_checkins" DROP CONSTRAINT IF EXISTS "rpm_checkins_spo2";--> statement-breakpoint
ALTER TABLE "rpm_checkins" ADD CONSTRAINT "rpm_checkins_spo2" CHECK ("rpm_checkins"."spo2" BETWEEN 50 AND 100);--> statement-breakpoint
DROP POLICY IF EXISTS "patient_read_team" ON "rpm_care_teams";--> statement-breakpoint
CREATE POLICY "patient_read_team" ON "rpm_care_teams" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_care_teams"."id" IN (SELECT care_team_id FROM public.rpm_patients WHERE auth_user_id = (SELECT auth.uid())));--> statement-breakpoint
DROP POLICY IF EXISTS "checkins_read_own" ON "rpm_checkins";--> statement-breakpoint
CREATE POLICY "checkins_read_own" ON "rpm_checkins" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_checkins"."patient_id" = (SELECT private.my_patient_id()));--> statement-breakpoint
DROP POLICY IF EXISTS "checkins_add" ON "rpm_checkins";--> statement-breakpoint
CREATE POLICY "checkins_add" ON "rpm_checkins" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("rpm_checkins"."patient_id" = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));--> statement-breakpoint
DROP POLICY IF EXISTS "consents_read_own" ON "rpm_consents";--> statement-breakpoint
CREATE POLICY "consents_read_own" ON "rpm_consents" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_consents"."patient_id" = (SELECT private.my_patient_id()));--> statement-breakpoint
DROP POLICY IF EXISTS "consents_give" ON "rpm_consents";--> statement-breakpoint
CREATE POLICY "consents_give" ON "rpm_consents" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("rpm_consents"."patient_id" = (SELECT private.my_patient_id()) AND "rpm_consents"."withdrawn_at" IS NULL);--> statement-breakpoint
DROP POLICY IF EXISTS "family_members_read_own" ON "rpm_family_members";--> statement-breakpoint
CREATE POLICY "family_members_read_own" ON "rpm_family_members" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_family_members"."patient_id" = (SELECT private.my_patient_id()));--> statement-breakpoint
DROP POLICY IF EXISTS "family_members_add" ON "rpm_family_members";--> statement-breakpoint
CREATE POLICY "family_members_add" ON "rpm_family_members" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("rpm_family_members"."patient_id" = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));--> statement-breakpoint
DROP POLICY IF EXISTS "family_members_change" ON "rpm_family_members";--> statement-breakpoint
CREATE POLICY "family_members_change" ON "rpm_family_members" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("rpm_family_members"."patient_id" = (SELECT private.my_patient_id())) WITH CHECK ("rpm_family_members"."patient_id" = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));--> statement-breakpoint
DROP POLICY IF EXISTS "family_members_remove" ON "rpm_family_members";--> statement-breakpoint
CREATE POLICY "family_members_remove" ON "rpm_family_members" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("rpm_family_members"."patient_id" = (SELECT private.my_patient_id()));--> statement-breakpoint
DROP POLICY IF EXISTS "health_profiles_read_own" ON "rpm_health_profiles";--> statement-breakpoint
CREATE POLICY "health_profiles_read_own" ON "rpm_health_profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_health_profiles"."patient_id" = (SELECT private.my_patient_id()));--> statement-breakpoint
DROP POLICY IF EXISTS "health_profiles_add" ON "rpm_health_profiles";--> statement-breakpoint
CREATE POLICY "health_profiles_add" ON "rpm_health_profiles" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("rpm_health_profiles"."patient_id" = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));--> statement-breakpoint
DROP POLICY IF EXISTS "health_profiles_change" ON "rpm_health_profiles";--> statement-breakpoint
CREATE POLICY "health_profiles_change" ON "rpm_health_profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("rpm_health_profiles"."patient_id" = (SELECT private.my_patient_id())) WITH CHECK ("rpm_health_profiles"."patient_id" = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));--> statement-breakpoint
DROP POLICY IF EXISTS "medicines_read_own" ON "rpm_medicines";--> statement-breakpoint
CREATE POLICY "medicines_read_own" ON "rpm_medicines" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_medicines"."patient_id" = (SELECT private.my_patient_id()));--> statement-breakpoint
DROP POLICY IF EXISTS "medicines_add" ON "rpm_medicines";--> statement-breakpoint
CREATE POLICY "medicines_add" ON "rpm_medicines" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("rpm_medicines"."patient_id" = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));--> statement-breakpoint
DROP POLICY IF EXISTS "patient_read_own" ON "rpm_patients";--> statement-breakpoint
CREATE POLICY "patient_read_own" ON "rpm_patients" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_patients"."auth_user_id" = (SELECT auth.uid()));--> statement-breakpoint
DROP POLICY IF EXISTS "patient_update_own" ON "rpm_patients";--> statement-breakpoint
CREATE POLICY "patient_update_own" ON "rpm_patients" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("rpm_patients"."auth_user_id" = (SELECT auth.uid())) WITH CHECK ("rpm_patients"."auth_user_id" = (SELECT auth.uid()) AND (SELECT private.has_consent()));--> statement-breakpoint
DROP POLICY IF EXISTS "watch_daily_read_own" ON "rpm_watch_daily";--> statement-breakpoint
CREATE POLICY "watch_daily_read_own" ON "rpm_watch_daily" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_watch_daily"."patient_id" = (SELECT private.my_patient_id()));--> statement-breakpoint
DROP POLICY IF EXISTS "watch_links_read_own" ON "rpm_watch_links";--> statement-breakpoint
CREATE POLICY "watch_links_read_own" ON "rpm_watch_links" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rpm_watch_links"."patient_id" = (SELECT private.my_patient_id()));
