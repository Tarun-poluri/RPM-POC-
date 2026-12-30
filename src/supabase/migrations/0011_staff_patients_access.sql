-- Adding and onboarding patients (BR-69, 82, 85, 87). No policy is loosened: staff still only read, and
-- every write goes through the functions below, which check the care team and record the audit row.
REVOKE ALL ON public.rpm_onboarding_items, public.rpm_outbox FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_onboarding_items, public.rpm_outbox TO authenticated;
--> statement-breakpoint
CREATE SEQUENCE public.rpm_patient_code_seq;
--> statement-breakpoint
REVOKE ALL ON SEQUENCE public.rpm_patient_code_seq FROM anon, authenticated;
--> statement-breakpoint
CREATE FUNCTION private.refuse_real_team_simulation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.is_simulated AND NOT EXISTS (SELECT 1 FROM public.rpm_care_teams WHERE id = NEW.care_team_id AND is_demo) THEN
    RAISE EXCEPTION 'simulated patients belong only to a demo care team' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_patients_simulated_in_demo BEFORE INSERT OR UPDATE OF is_simulated, care_team_id
  ON public.rpm_patients FOR EACH ROW EXECUTE FUNCTION private.refuse_real_team_simulation();
--> statement-breakpoint
-- Adds a patient to the caller's own care team, with the next free code, and records the sign-up link
-- in the outbox. No provider is connected, so the message is marked test mode and never sent.
CREATE FUNCTION public.rpm_add_patient(
  p_full_name text, p_phone text, p_date_of_birth date, p_reminder_time time, p_doctor_id uuid, p_watch_loan text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_team uuid := private.clinical_team_id();
  v_number text;
  v_code text;
  v_id uuid;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rpm_staff
      WHERE id = p_doctor_id AND role = 'doctor' AND status = 'active' AND care_team_id = v_team) THEN
    RAISE EXCEPTION 'doctor is not in this care team' USING ERRCODE = 'RP400';
  END IF;
  -- Codes already in use (the seeded ones) are stepped over.
  LOOP
    v_number := nextval('public.rpm_patient_code_seq')::text;
    v_code := 'P-' || lpad(v_number, greatest(4, length(v_number)), '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.rpm_patients WHERE code = v_code);
  END LOOP;
  INSERT INTO public.rpm_patients
    (care_team_id, code, phone, full_name, date_of_birth, reminder_time, doctor_id, watch_loan)
  VALUES (v_team, v_code, p_phone, p_full_name, p_date_of_birth, p_reminder_time, p_doctor_id, p_watch_loan)
  RETURNING id INTO v_id;
  -- The nurse confirmed this before adding them (FEAT-10 4).
  INSERT INTO public.rpm_onboarding_items (patient_id, item, done, ticked_by)
  VALUES (v_id, 'garmin_phone', true, private.staff_id());
  INSERT INTO public.rpm_outbox (patient_id, patient_code, channel, kind, body, status)
  VALUES (v_id, v_code, 'whatsapp', 'signup_link',
    'RPM sign-up link for patient code ' || v_code || ': /signup', 'test_mode');
  PERFORM public.rpm_write_audit('Added patient', v_code);
  RETURN v_id;
END $$;
--> statement-breakpoint
-- The code of a patient in the caller's care team. Any other patient does not exist to them.
CREATE FUNCTION private.team_patient_code(p_patient_id uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_code text;
BEGIN
  SELECT code INTO v_code FROM public.rpm_patients
    WHERE id = p_patient_id AND care_team_id = private.clinical_team_id();
  IF v_code IS NULL THEN
    RAISE EXCEPTION 'patient not found' USING ERRCODE = 'RP404';
  END IF;
  RETURN v_code;
END $$;
--> statement-breakpoint
CREATE FUNCTION public.rpm_set_onboarding_item(p_patient_id uuid, p_item text, p_done boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_code text := private.team_patient_code(p_patient_id);
BEGIN
  IF p_item NOT IN ('garmin_phone', 'garmin_account', 'watch_paired', 'spo2_sleep', 'battery_off', 'habits') THEN
    RAISE EXCEPTION 'unknown checklist item' USING ERRCODE = '22023';
  END IF;
  -- The row lock keeps a tick and "Finish setup" from passing each other.
  IF (SELECT onboarded_at FROM public.rpm_patients WHERE id = p_patient_id FOR UPDATE) IS NOT NULL THEN
    RAISE EXCEPTION 'setup already finished' USING ERRCODE = 'RP410';
  END IF;
  INSERT INTO public.rpm_onboarding_items (patient_id, item, done, ticked_by)
  VALUES (p_patient_id, p_item, p_done, private.staff_id())
  ON CONFLICT (patient_id, item) DO UPDATE SET done = p_done, ticked_by = private.staff_id(), ticked_at = now();
  PERFORM public.rpm_write_audit(
    CASE WHEN p_done THEN 'Ticked checklist item ' ELSE 'Unticked checklist item ' END || p_item, v_code);
END $$;
--> statement-breakpoint
-- Onboarding is complete only when the patient has done their own steps, the first watch data has
-- arrived (BR-69) and every nurse item is ticked.
CREATE FUNCTION public.rpm_finish_onboarding(p_patient_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_code text := private.team_patient_code(p_patient_id);
  v_patient public.rpm_patients;
BEGIN
  SELECT * INTO v_patient FROM public.rpm_patients WHERE id = p_patient_id FOR UPDATE;
  IF v_patient.onboarded_at IS NOT NULL THEN
    RAISE EXCEPTION 'setup already finished' USING ERRCODE = 'RP410';
  END IF;
  IF v_patient.auth_user_id IS NULL
    OR coalesce(v_patient.city, '') = '' OR v_patient.gender IS NULL
    OR (SELECT count(DISTINCT kind) FROM public.rpm_consents
          WHERE patient_id = p_patient_id AND withdrawn_at IS NULL) < 2
    OR NOT EXISTS (SELECT 1 FROM public.rpm_health_profiles WHERE patient_id = p_patient_id)
    OR NOT EXISTS (SELECT 1 FROM public.rpm_watch_links WHERE patient_id = p_patient_id AND linked)
    OR NOT EXISTS (SELECT 1 FROM public.rpm_watch_daily WHERE patient_id = p_patient_id)
    OR (SELECT count(*) FROM public.rpm_onboarding_items WHERE patient_id = p_patient_id AND done) < 6
  THEN
    RAISE EXCEPTION 'checklist incomplete' USING ERRCODE = 'RP409';
  END IF;
  UPDATE public.rpm_patients SET onboarded_at = now() WHERE id = p_patient_id;
  PERFORM public.rpm_write_audit('Finished patient setup', v_code);
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.team_patient_code(uuid), private.refuse_real_team_simulation()
  FROM public, anon, authenticated;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_add_patient(text, text, date, time, uuid, text),
  public.rpm_set_onboarding_item(uuid, text, boolean), public.rpm_finish_onboarding(uuid) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_add_patient(text, text, date, time, uuid, text),
  public.rpm_set_onboarding_item(uuid, text, boolean), public.rpm_finish_onboarding(uuid) TO authenticated;
