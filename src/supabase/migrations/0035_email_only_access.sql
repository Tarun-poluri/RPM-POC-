-- Email replaces the mobile number. Patients sign in with email and password, are added by email, and every
-- message is email (still test mode: nothing is sent). Old phone columns stay, unused.

-- Whether a sign-in can still be used. A login made with a phone code, before this change, cannot.
CREATE FUNCTION private.has_email_login(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user AND email IS NOT NULL AND email <> '');
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.has_email_login(uuid) FROM public, anon, authenticated;
--> statement-breakpoint
-- Joins a patient's login to the record staff created, by the account's email. Only an account the app made
-- for a patient can: `role` is in app_metadata, which users cannot change. A record that already has a working
-- login is never taken over, and a staff email is never a patient.
CREATE OR REPLACE FUNCTION public.rpm_link_patient() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_email text;
  v_id uuid;
BEGIN
  SELECT lower(email) INTO v_email FROM auth.users
    WHERE id = (SELECT auth.uid()) AND email_confirmed_at IS NOT NULL AND raw_app_meta_data ->> 'role' = 'patient';
  IF v_email IS NULL OR EXISTS (SELECT 1 FROM public.rpm_staff
      WHERE lower(email) = v_email OR auth_user_id = (SELECT auth.uid())) THEN
    RETURN NULL;
  END IF;
  SELECT id INTO v_id FROM public.rpm_patients WHERE auth_user_id = (SELECT auth.uid());
  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;
  UPDATE public.rpm_patients SET auth_user_id = (SELECT auth.uid())
    WHERE lower(email) = v_email AND (auth_user_id IS NULL OR NOT private.has_email_login(auth_user_id))
    RETURNING id INTO v_id;
  RETURN v_id;
END $$;
--> statement-breakpoint
-- What sign-up may do with an email: 'open' (a record with no login), 'exists' or 'none'. Only the server asks.
CREATE FUNCTION public.rpm_patient_signup_state(p_email text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.rpm_staff WHERE lower(email) = lower(p_email)) THEN 'exists'
    ELSE coalesce((SELECT CASE WHEN private.has_email_login(auth_user_id) THEN 'exists' ELSE 'open' END
      FROM public.rpm_patients WHERE lower(email) = lower(p_email)), 'none')
  END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_patient_signup_state(text) FROM public, anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_patient_signup_state(text) TO service_role;
--> statement-breakpoint
-- Signed-out visitors can no longer ask whether someone has signed up.
DROP FUNCTION public.rpm_is_signed_up(text);
--> statement-breakpoint
-- The email is how a patient signs in, so only staff set it, and only through the functions below.
REVOKE UPDATE (email) ON public.rpm_patients FROM authenticated;
--> statement-breakpoint
-- An email staff may put on a patient record: well formed, and not a staff member's.
CREATE FUNCTION private.check_patient_email(p_email text) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_email IS NULL OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(p_email) > 100 THEN
    RAISE EXCEPTION 'invalid email' USING ERRCODE = 'RP460';
  END IF;
  IF EXISTS (SELECT 1 FROM public.rpm_staff WHERE lower(email) = lower(p_email)) THEN
    RAISE EXCEPTION 'staff email' USING ERRCODE = 'RP462';
  END IF;
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.check_patient_email(text) FROM public, anon, authenticated;
--> statement-breakpoint
DROP FUNCTION public.rpm_add_patient(text, text, date, time, uuid, text, text);
--> statement-breakpoint
CREATE FUNCTION public.rpm_add_patient(
  p_full_name text, p_email text, p_date_of_birth date, p_reminder_time time, p_doctor_id uuid, p_watch_loan text,
  p_patient_code text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_team uuid := private.clinical_team_id();
  v_email text := lower(trim(p_email));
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
  PERFORM private.check_patient_email(v_email);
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
      (care_team_id, code, email, full_name, date_of_birth, reminder_time, doctor_id, watch_loan)
    VALUES (v_team, v_code, v_email, p_full_name, p_date_of_birth, p_reminder_time, p_doctor_id, p_watch_loan)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    -- Two adds can take one code or one email at the same moment.
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    IF v_constraint = 'rpm_patients_code_unique' THEN
      RAISE EXCEPTION 'patient code in use' USING ERRCODE = 'RP450';
    END IF;
    IF v_constraint = 'rpm_patients_email_unique' THEN
      RAISE EXCEPTION 'email in use' USING ERRCODE = 'RP461';
    END IF;
    RAISE;
  END;
  -- The nurse confirmed this before adding them (FEAT-10 4).
  INSERT INTO public.rpm_onboarding_items (patient_id, item, done, ticked_by)
  VALUES (v_id, 'garmin_phone', true, private.staff_id());
  INSERT INTO public.rpm_outbox (patient_id, patient_code, channel, kind, body, status)
  VALUES (v_id, v_code, 'email', 'signup_link',
    'RPM sign-up link for patient code ' || v_code || ': /signup', 'test_mode');
  PERFORM public.rpm_write_audit('Added patient', v_code);
  RETURN v_id;
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_add_patient(text, text, date, time, uuid, text, text) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_add_patient(text, text, date, time, uuid, text, text) TO authenticated;
--> statement-breakpoint
-- Whether the caller, a nurse or doctor of the patient's team, may still add or correct the email.
CREATE FUNCTION public.rpm_email_editable(p_patient_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.rpm_patients
    WHERE id = p_patient_id AND care_team_id = private.clinical_team_id()
      AND (auth_user_id IS NULL OR NOT private.has_email_login(auth_user_id)));
$$;
--> statement-breakpoint
CREATE FUNCTION public.rpm_set_patient_email(p_patient_id uuid, p_email text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_team uuid := private.clinical_team_id();
  v_email text := lower(trim(p_email));
  v_patient record;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT code, auth_user_id INTO v_patient FROM public.rpm_patients
    WHERE id = p_patient_id AND care_team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'patient not found' USING ERRCODE = 'RP404';
  END IF;
  -- Once they sign in with it, changing it here would only break their sign-in.
  IF private.has_email_login(v_patient.auth_user_id) THEN
    RAISE EXCEPTION 'patient has a login' USING ERRCODE = 'RP463';
  END IF;
  PERFORM private.check_patient_email(v_email);
  BEGIN
    UPDATE public.rpm_patients SET email = v_email WHERE id = p_patient_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'email in use' USING ERRCODE = 'RP461';
  END;
  PERFORM public.rpm_write_audit('Changed patient email', v_patient.code);
END $$;
--> statement-breakpoint
CREATE FUNCTION public.rpm_set_clinic_email(p_team_id uuid, p_email text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_email text := lower(trim(p_email));
BEGIN
  IF coalesce(private.staff_role(), '') <> 'clinic_admin' THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF v_email IS NULL OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(v_email) > 100 THEN
    RAISE EXCEPTION 'invalid email' USING ERRCODE = 'RP460';
  END IF;
  UPDATE public.rpm_care_teams SET clinic_email = v_email WHERE id = p_team_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'care team not found' USING ERRCODE = 'PGRST116';
  END IF;
  PERFORM public.rpm_write_audit('Changed clinic email');
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_email_editable(uuid), public.rpm_set_patient_email(uuid, text),
  public.rpm_set_clinic_email(uuid, text) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_email_editable(uuid), public.rpm_set_patient_email(uuid, text),
  public.rpm_set_clinic_email(uuid, text) TO authenticated;
--> statement-breakpoint
-- A failed message is no longer sent again another way: email is the only way (BR-39 ends).
DROP TRIGGER rpm_outbox_sms_fallback ON public.rpm_outbox;
--> statement-breakpoint
DROP FUNCTION private.sms_fallback();
--> statement-breakpoint
-- Every message to staff or patients is email.
CREATE OR REPLACE FUNCTION private.send_message(p_alert uuid, p_patient uuid, p_code text, p_staff uuid, p_channel text, p_kind text, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_link text := '';
BEGIN
  IF p_channel = 'email' THEN
    SELECT CASE role WHEN 'doctor' THEN ' Open: /doctor/alert/' ELSE ' Open: /nurse/alert/' END || p_alert
      INTO v_link FROM public.rpm_staff WHERE id = p_staff;
  END IF;
  INSERT INTO public.rpm_outbox
    (patient_id, patient_code, channel, kind, body, status, alert_id, recipient_staff_id)
  VALUES (p_patient, p_code, p_channel, p_kind, p_body || v_link, 'test_mode', p_alert, p_staff);
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.notify_step(p_alert rpm_alerts, p_step text, p_now timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_patient record;
  v_staff uuid;
  v_channel text;
  v_channels text[] := ARRAY['email'];
  v_count integer := 0;
BEGIN
  IF EXISTS (SELECT 1 FROM public.rpm_alert_events
      WHERE alert_id = p_alert.id AND kind = 'notified' AND details ->> 'step' = p_step) THEN
    RETURN;
  END IF;
  SELECT code, care_team_id INTO v_patient FROM public.rpm_patients WHERE id = p_alert.patient_id;

  FOR v_staff IN
    SELECT s.id FROM public.rpm_staff s
    WHERE s.status = 'active' AND CASE
      WHEN p_step = 'urgent_on_call' THEN EXISTS (SELECT 1 FROM public.rpm_on_call_shifts o
        WHERE o.staff_id = s.id AND o.starts_at <= p_now AND o.ends_at > p_now)
      ELSE s.care_team_id = v_patient.care_team_id
        AND s.role::text = CASE WHEN p_step LIKE '%\_nurse' THEN 'nurse' ELSE 'doctor' END
    END
  LOOP
    INSERT INTO public.rpm_notifications (staff_id, patient_id, patient_code, alert_id, step)
    VALUES (v_staff, p_alert.patient_id, v_patient.code, p_alert.id, p_step) ON CONFLICT DO NOTHING;
    FOREACH v_channel IN ARRAY v_channels LOOP
      PERFORM private.send_message(p_alert.id, p_alert.patient_id, v_patient.code, v_staff, v_channel, p_step,
        'RPM: ' || initcap(p_alert.level::text) || ' alert for patient code ' || v_patient.code || '.');
    END LOOP;
    v_count := v_count + 1;
  END LOOP;

  IF v_count > 0 THEN
    INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
    VALUES (p_alert.id, p_alert.patient_id, 'notified', p_alert.level,
      jsonb_build_object('step', p_step, 'recipients', v_count, 'channels', to_jsonb(v_channels)));
  END IF;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.tell_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_alert public.rpm_alerts;
  v_staff uuid;
BEGIN
  SELECT * INTO v_alert FROM public.rpm_alerts WHERE id = NEW.alert_id;
  IF v_alert.status <> 'acknowledged'
    OR NOT ((NEW.kind = 'raised' AND NEW.level = 'urgent')
      OR (NEW.kind = 'updated' AND v_alert.rule IN ('red_flag', 'critical_spo2'))) THEN
    RETURN NULL;
  END IF;
  FOR v_staff IN
    SELECT s.id FROM public.rpm_staff s
    WHERE s.status = 'active' AND (s.id = v_alert.owner_id OR (
      NOT EXISTS (SELECT 1 FROM public.rpm_staff WHERE id = v_alert.owner_id AND status = 'active')
      AND s.role IN ('nurse', 'doctor')
      AND s.care_team_id = (SELECT care_team_id FROM public.rpm_patients WHERE id = v_alert.patient_id)))
  LOOP
    PERFORM private.tell_staff(v_alert, v_staff, 'urgent_repeat', ARRAY['email'],
      'New check-in on an Urgent alert you have.');
  END LOOP;
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  SELECT v_alert.id, v_alert.patient_id, 'owner_told', v_alert.level, jsonb_build_object('owner', full_name)
    FROM public.rpm_staff WHERE id = v_alert.owner_id AND status = 'active';
  RETURN NULL;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.remind_owner(p_alert uuid, p_now timestamp with time zone DEFAULT now())
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_alert public.rpm_alerts;
  v_name text;
BEGIN
  SELECT * INTO v_alert FROM public.rpm_alerts WHERE id = p_alert FOR UPDATE;
  IF v_alert.status IS DISTINCT FROM 'acknowledged' OR v_alert.level <> 'urgent'
    OR v_alert.acknowledged_at IS NULL OR p_now < v_alert.acknowledged_at + interval '60 minutes'
    OR EXISTS (SELECT 1 FROM public.rpm_alert_events WHERE alert_id = p_alert AND kind = 'reminded') THEN
    RETURN;
  END IF;
  SELECT full_name INTO v_name FROM public.rpm_staff WHERE id = v_alert.owner_id AND status = 'active';
  IF v_name IS NULL THEN
    RETURN;
  END IF;
  PERFORM private.tell_staff(v_alert, v_alert.owner_id, 'urgent_reminder', ARRAY['email'],
    'An Urgent alert you acknowledged is not resolved.');
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  VALUES (p_alert, v_alert.patient_id, 'reminded', v_alert.level, jsonb_build_object('owner', v_name));
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.add_tasks(p_patient uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_rules jsonb := (private.active_thresholds()).rules;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_onboarded date;
  v_code text;
  v_data timestamptz;
  v_since date;
BEGIN
  SELECT (onboarded_at AT TIME ZONE 'Asia/Kolkata')::date, code INTO v_onboarded, v_code
    FROM public.rpm_patients WHERE id = p_patient;
  IF v_onboarded IS NULL THEN
    RETURN;
  END IF;

  SELECT greatest(w.linked_at, coalesce(w.last_synced_at,
      (SELECT (max(day) + 1)::timestamp AT TIME ZONE 'Asia/Kolkata' FROM public.rpm_watch_daily
        WHERE patient_id = p_patient)))
    INTO v_data FROM public.rpm_watch_links w WHERE w.patient_id = p_patient AND w.linked;
  -- No clinical content, and the patient code only (BR-38). Nothing is sent without a provider.
  IF v_data <= now() - interval '12 hours' AND NOT EXISTS (SELECT 1 FROM public.rpm_outbox
      WHERE patient_id = p_patient AND kind = 'sync_nudge' AND created_at > v_data) THEN
    INSERT INTO public.rpm_outbox (patient_id, patient_code, channel, kind, body, status)
    VALUES (p_patient, v_code, 'email', 'sync_nudge',
      'RPM: please open the Garmin Connect app to sync your watch. Patient code ' || v_code || '.', 'test_mode');
  END IF;
  IF v_data <= now() - make_interval(hours => (v_rules ->> 'dataGapHours')::integer) THEN
    INSERT INTO public.rpm_tasks (patient_id, kind, since)
    VALUES (p_patient, 'data_gap', (v_data AT TIME ZONE 'Asia/Kolkata')::date)
    ON CONFLICT DO NOTHING;
  ELSE
    -- Data has arrived again, or the watch is not linked.
    UPDATE public.rpm_tasks SET closed_at = now()
      WHERE patient_id = p_patient AND kind = 'data_gap' AND closed_at IS NULL;
  END IF;

  -- Whole days missed, after the last check-in or the day setup finished. Today is not over yet.
  SELECT greatest(v_onboarded, (max(created_at) AT TIME ZONE 'Asia/Kolkata')::date) INTO v_since
    FROM public.rpm_checkins WHERE patient_id = p_patient;
  UPDATE public.rpm_tasks SET closed_at = now()
    WHERE patient_id = p_patient AND kind = 'missed_checkins' AND closed_at IS NULL AND since < v_since;
  IF v_today - v_since - 1 >= (v_rules ->> 'missedCheckinDays')::integer THEN
    INSERT INTO public.rpm_tasks (patient_id, kind, since) VALUES (p_patient, 'missed_checkins', v_since)
    ON CONFLICT DO NOTHING;
  END IF;
END $function$;
--> statement-breakpoint
-- Demo and simulated patients get an invented email, and the demo teams a clinic email. Blanks only.
UPDATE public.rpm_patients p SET email = lower(p.code) || '@patients.example'
  FROM public.rpm_care_teams t
  WHERE t.id = p.care_team_id AND t.is_demo AND coalesce(p.email, '') = ''
    AND (p.is_simulated OR p.code IN ('P-0036', 'P-0037', 'P-0038', 'P-0039', 'P-0040', 'P-0041'));
--> statement-breakpoint
UPDATE public.rpm_care_teams SET clinic_email = 'care-team@clinic.example'
  WHERE is_demo AND coalesce(clinic_email, '') = '';
