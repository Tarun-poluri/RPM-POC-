CREATE SCHEMA IF NOT EXISTS private;
--> statement-breakpoint
GRANT USAGE ON SCHEMA private TO authenticated;
--> statement-breakpoint
CREATE FUNCTION private.my_patient_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT id FROM public.rpm_patients WHERE auth_user_id = (SELECT auth.uid()) $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.my_patient_id() FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.my_patient_id() TO authenticated;
--> statement-breakpoint
CREATE FUNCTION private.has_consent() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT count(DISTINCT kind) = 2 FROM public.rpm_consents
     WHERE patient_id = private.my_patient_id() AND withdrawn_at IS NULL $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.has_consent() FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.has_consent() TO authenticated;
--> statement-breakpoint
ALTER TABLE public.rpm_consents ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_consents FROM anon, authenticated;
--> statement-breakpoint
CREATE POLICY consents_read_own ON public.rpm_consents FOR SELECT TO authenticated USING (patient_id = (SELECT private.my_patient_id()));
--> statement-breakpoint
ALTER TABLE public.rpm_family_members ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_family_members FROM anon, authenticated;
--> statement-breakpoint
CREATE POLICY family_members_read_own ON public.rpm_family_members FOR SELECT TO authenticated USING (patient_id = (SELECT private.my_patient_id()));
--> statement-breakpoint
ALTER TABLE public.rpm_health_profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_health_profiles FROM anon, authenticated;
--> statement-breakpoint
CREATE POLICY health_profiles_read_own ON public.rpm_health_profiles FOR SELECT TO authenticated USING (patient_id = (SELECT private.my_patient_id()));
--> statement-breakpoint
ALTER TABLE public.rpm_medicines ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_medicines FROM anon, authenticated;
--> statement-breakpoint
CREATE POLICY medicines_read_own ON public.rpm_medicines FOR SELECT TO authenticated USING (patient_id = (SELECT private.my_patient_id()));
--> statement-breakpoint
ALTER TABLE public.rpm_watch_links ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_watch_links FROM anon, authenticated;
--> statement-breakpoint
CREATE POLICY watch_links_read_own ON public.rpm_watch_links FOR SELECT TO authenticated USING (patient_id = (SELECT private.my_patient_id()));
--> statement-breakpoint
ALTER TABLE public.rpm_checkins ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_checkins FROM anon, authenticated;
--> statement-breakpoint
CREATE POLICY checkins_read_own ON public.rpm_checkins FOR SELECT TO authenticated USING (patient_id = (SELECT private.my_patient_id()));
--> statement-breakpoint
ALTER TABLE public.rpm_watch_daily ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_watch_daily FROM anon, authenticated;
--> statement-breakpoint
CREATE POLICY watch_daily_read_own ON public.rpm_watch_daily FOR SELECT TO authenticated USING (patient_id = (SELECT private.my_patient_id()));
--> statement-breakpoint
GRANT SELECT, INSERT ON public.rpm_consents TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rpm_family_members TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON public.rpm_health_profiles TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT ON public.rpm_medicines TO authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_watch_links TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT ON public.rpm_checkins TO authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_watch_daily TO authenticated;
--> statement-breakpoint
CREATE POLICY consents_give ON public.rpm_consents FOR INSERT TO authenticated WITH CHECK (patient_id = (SELECT private.my_patient_id()) AND withdrawn_at IS NULL);
--> statement-breakpoint
CREATE POLICY family_members_add ON public.rpm_family_members FOR INSERT TO authenticated WITH CHECK (patient_id = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));
--> statement-breakpoint
CREATE POLICY health_profiles_add ON public.rpm_health_profiles FOR INSERT TO authenticated WITH CHECK (patient_id = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));
--> statement-breakpoint
CREATE POLICY medicines_add ON public.rpm_medicines FOR INSERT TO authenticated WITH CHECK (patient_id = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));
--> statement-breakpoint
CREATE POLICY checkins_add ON public.rpm_checkins FOR INSERT TO authenticated WITH CHECK (patient_id = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));
--> statement-breakpoint
CREATE POLICY family_members_change ON public.rpm_family_members FOR UPDATE TO authenticated USING (patient_id = (SELECT private.my_patient_id())) WITH CHECK (patient_id = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));
--> statement-breakpoint
CREATE POLICY health_profiles_change ON public.rpm_health_profiles FOR UPDATE TO authenticated USING (patient_id = (SELECT private.my_patient_id())) WITH CHECK (patient_id = (SELECT private.my_patient_id()) AND (SELECT private.has_consent()));
--> statement-breakpoint
CREATE POLICY family_members_remove ON public.rpm_family_members FOR DELETE TO authenticated USING (patient_id = (SELECT private.my_patient_id()));
--> statement-breakpoint
ALTER TABLE public.rpm_checkins ADD CONSTRAINT rpm_checkins_spo2 CHECK (spo2 BETWEEN 50 AND 100);
--> statement-breakpoint
-- No personal details before both consents.
ALTER POLICY patient_update_own ON public.rpm_patients
  WITH CHECK (auth_user_id = (SELECT auth.uid()) AND (SELECT private.has_consent()));
--> statement-breakpoint
CREATE FUNCTION public.rpm_set_watch_link(p_linked boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid := private.my_patient_id();
BEGIN
  IF v_id IS NULL OR (p_linked AND NOT private.has_consent()) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.rpm_watch_links AS w (patient_id, linked, linked_at)
  VALUES (v_id, p_linked, CASE WHEN p_linked THEN now() END)
  ON CONFLICT (patient_id) DO UPDATE SET linked = p_linked,
    linked_at = CASE WHEN p_linked THEN now() ELSE w.linked_at END,
    unlinked_at = CASE WHEN p_linked THEN w.unlinked_at ELSE now() END;
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_set_watch_link(boolean) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_set_watch_link(boolean) TO authenticated;
--> statement-breakpoint
CREATE FUNCTION public.rpm_complete_setup() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.has_consent() OR NOT EXISTS (
    SELECT 1 FROM public.rpm_health_profiles WHERE patient_id = private.my_patient_id()) THEN
    RAISE EXCEPTION 'setup incomplete' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.rpm_patients SET setup_completed_at = coalesce(setup_completed_at, now())
    WHERE id = private.my_patient_id();
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_complete_setup() FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_complete_setup() TO authenticated;
