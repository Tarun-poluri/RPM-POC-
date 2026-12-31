-- Staff may give the patient code when adding a patient (FEAT-10 1). The six-argument function is replaced,
-- not kept beside this one, so a call can only ever match one. A call without a code still works.
DROP FUNCTION public.rpm_add_patient(text, text, date, time, uuid, text);
--> statement-breakpoint
CREATE FUNCTION public.rpm_add_patient(
  p_full_name text, p_phone text, p_date_of_birth date, p_reminder_time time, p_doctor_id uuid, p_watch_loan text,
  p_patient_code text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_team uuid := private.clinical_team_id();
  v_number text;
  v_code text := upper(p_patient_code);
  v_id uuid;
  v_constraint text;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rpm_staff
      WHERE id = p_doctor_id AND role = 'doctor' AND status = 'active' AND care_team_id = v_team) THEN
    RAISE EXCEPTION 'doctor is not in this care team' USING ERRCODE = 'RP400';
  END IF;
  IF v_code IS NULL THEN
    -- Codes already in use (the seeded and the staff-entered ones) are stepped over.
    LOOP
      v_number := nextval('public.rpm_patient_code_seq')::text;
      v_code := 'P-' || lpad(v_number, greatest(4, length(v_number)), '0');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.rpm_patients WHERE code = v_code);
    END LOOP;
  ELSE
    -- Codes go into messages, so free text is never stored.
    IF v_code !~ '^P-[0-9]{4,6}$' THEN
      RAISE EXCEPTION 'invalid patient code' USING ERRCODE = 'RP451';
    END IF;
    IF EXISTS (SELECT 1 FROM public.rpm_patients WHERE code = v_code) THEN
      RAISE EXCEPTION 'patient code in use' USING ERRCODE = 'RP450';
    END IF;
  END IF;
  BEGIN
    INSERT INTO public.rpm_patients
      (care_team_id, code, phone, full_name, date_of_birth, reminder_time, doctor_id, watch_loan)
    VALUES (v_team, v_code, p_phone, p_full_name, p_date_of_birth, p_reminder_time, p_doctor_id, p_watch_loan)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    -- Two adds can take one code at the same moment. A used mobile number is raised as it was.
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    IF v_constraint = 'rpm_patients_code_unique' THEN
      RAISE EXCEPTION 'patient code in use' USING ERRCODE = 'RP450';
    END IF;
    RAISE;
  END;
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
REVOKE EXECUTE ON FUNCTION public.rpm_add_patient(text, text, date, time, uuid, text, text) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_add_patient(text, text, date, time, uuid, text, text) TO authenticated;
