-- Access rules for patients and care teams. New tables are not exposed until granted here.
ALTER TABLE public.rpm_care_teams ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.rpm_patients ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_care_teams, public.rpm_patients FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_care_teams, public.rpm_patients TO authenticated;
--> statement-breakpoint
-- A patient can never change their code, phone, care team or account link.
GRANT UPDATE (full_name, date_of_birth, gender, city, email, reminder_time)
  ON public.rpm_patients TO authenticated;
--> statement-breakpoint
CREATE POLICY patient_read_own ON public.rpm_patients FOR SELECT TO authenticated
  USING (auth_user_id = (SELECT auth.uid()));
--> statement-breakpoint
CREATE POLICY patient_update_own ON public.rpm_patients FOR UPDATE TO authenticated
  USING (auth_user_id = (SELECT auth.uid()))
  WITH CHECK (auth_user_id = (SELECT auth.uid()));
--> statement-breakpoint
CREATE POLICY patient_read_team ON public.rpm_care_teams FOR SELECT TO authenticated
  USING (id IN (SELECT care_team_id FROM public.rpm_patients WHERE auth_user_id = (SELECT auth.uid())));
--> statement-breakpoint
-- Joins a verified phone login to the record the nurse created. Returns null for an unknown number.
CREATE FUNCTION public.rpm_link_patient() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_phone text;
  v_id uuid;
BEGIN
  SELECT phone INTO v_phone FROM auth.users
    WHERE id = (SELECT auth.uid()) AND phone_confirmed_at IS NOT NULL;
  UPDATE public.rpm_patients SET auth_user_id = (SELECT auth.uid())
    WHERE phone = v_phone AND (auth_user_id IS NULL OR auth_user_id = (SELECT auth.uid()))
    RETURNING id INTO v_id;
  RETURN v_id;
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_link_patient() FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_link_patient() TO authenticated;
