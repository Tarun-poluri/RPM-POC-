-- The clinic's fixed settings and choices move from code into two tables. The screens and the engine read the
-- same rows. Every value is the one that was written in code, so alerts and escalation behave as before.
REVOKE ALL ON public.rpm_clinic_settings, public.rpm_lookup_options FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_clinic_settings, public.rpm_lookup_options TO authenticated;
--> statement-breakpoint
INSERT INTO public.rpm_clinic_settings (
  working_days, working_starts, working_ends, review_doctor_at, urgent_doctor_minutes, urgent_on_call_minutes,
  demo_urgent_doctor_minutes, demo_urgent_on_call_minutes, urgent_reminder_minutes, sync_nudge_hours,
  on_call_day_starts, ack_target_minutes, ack_target_percent, false_alarm_target_percent
) VALUES (ARRAY[1,2,3,4,5]::smallint[], '09:00', '18:00', '11:00', 10, 30, 1, 3, 60, 12, '09:00', 10, 90, 30)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO public.rpm_lookup_options (list, value, label, note, sort_order, is_exclusive, is_default) VALUES
  ('reminder_time', '08:00', '8:00 am', '', 1, false, false),
  ('reminder_time', '09:00', '9:00 am', '', 2, false, true),
  ('reminder_time', '12:00', '12:00 pm', '', 3, false, false),
  ('reminder_time', '19:00', '7:00 pm', '', 4, false, false),
  ('gender', 'female', 'Female', '', 1, false, false),
  ('gender', 'male', 'Male', '', 2, false, false),
  ('gender', 'other', 'Other', '', 3, false, false),
  ('gender', 'undisclosed', 'Prefer not to say', '', 4, false, false),
  ('breathlessness', '0', 'Only with hard exercise', '', 1, false, false),
  ('breathlessness', '1', 'When hurrying or walking uphill', '', 2, false, false),
  ('breathlessness', '2', 'I walk slower than people my age', '', 3, false, false),
  ('breathlessness', '3', 'I stop after about 100 metres', '', 4, false, false),
  ('breathlessness', '4', 'Too breathless to leave the house', '', 5, false, false),
  ('condition', 'Heart disease', 'Heart disease', '', 1, false, false),
  ('condition', 'High blood pressure', 'High blood pressure', '', 2, false, false),
  ('condition', 'Diabetes', 'Diabetes', '', 3, false, false),
  ('condition', 'Asthma', 'Asthma', '', 4, false, false),
  ('condition', 'None of these', 'None of these', '', 5, true, false),
  ('oxygen', 'no', 'No', '', 1, false, false),
  ('oxygen', 'some_hours', 'Some hours', '', 2, false, false),
  ('oxygen', 'most_of_day', 'Most of the day', '', 3, false, false),
  ('smoking', 'never', 'Never', '', 1, false, false),
  ('smoking', 'stopped', 'Stopped', '', 2, false, false),
  ('smoking', 'current', 'Still smoke', '', 3, false, false),
  ('breathing', 'same', 'Same as usual', '', 1, false, false),
  ('breathing', 'worse', 'Worse than usual', '', 2, false, false),
  ('breathing', 'much_worse', 'Much worse', '', 3, false, false),
  ('alert_outcome', 'called_no_action', 'Called patient, no action needed', '', 1, false, false),
  ('alert_outcome', 'self_management', 'Advised rescue medicine or self-management plan', '', 2, false, false),
  ('alert_outcome', 'clinic_visit', 'Asked to visit the clinic', '', 3, false, false),
  ('alert_outcome', 'emergency_care', 'Sent to emergency care', '', 4, false, false),
  ('alert_outcome', 'false_alarm', 'False alarm or device problem', '', 5, false, false),
  ('alert_outcome', 'unreachable', 'Patient could not be reached', '', 6, false, false),
  ('checklist_item', 'garmin_phone', 'Phone runs Garmin Connect', '', 1, false, false),
  ('checklist_item', 'garmin_account', 'Garmin account created', 'The patient''s own account', 2, false, false),
  ('checklist_item', 'watch_paired', 'Watch paired with Garmin Connect', '', 3, false, false),
  ('checklist_item', 'spo2_sleep', 'SpO2 set to "During Sleep"', '', 4, false, false),
  ('checklist_item', 'battery_off', 'Battery optimisation turned off for Garmin Connect', '', 5, false, false),
  ('checklist_item', 'habits', 'Taught three habits', 'Daily check-in, charging routine, when to call 112/108', 6, false, false)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- The one settings row. STRICT: without it the engine stops with an error rather than silently not escalating.
CREATE FUNCTION private.clinic_settings() RETURNS public.rpm_clinic_settings
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_settings public.rpm_clinic_settings;
BEGIN
  SELECT * INTO STRICT v_settings FROM public.rpm_clinic_settings;
  RETURN v_settings;
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.clinic_settings() FROM public, anon, authenticated;
--> statement-breakpoint
-- A working day of the clinic, other than a public holiday (BR-34).
CREATE OR REPLACE FUNCTION private.is_working_day(p_day date) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT extract(isodow FROM p_day)::smallint = ANY((private.clinic_settings()).working_days)
    AND NOT EXISTS (SELECT 1 FROM public.rpm_public_holidays WHERE day = p_day)
$$;
--> statement-breakpoint
-- The clinic's working hours in India, on a working day.
CREATE OR REPLACE FUNCTION private.is_working_time(p_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT private.is_working_day((p_at AT TIME ZONE 'Asia/Kolkata')::date)
    AND (p_at AT TIME ZONE 'Asia/Kolkata')::time >= (private.clinic_settings()).working_starts
    AND (p_at AT TIME ZONE 'Asia/Kolkata')::time < (private.clinic_settings()).working_ends
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.escalate(p_alert uuid, p_now timestamptz DEFAULT now()) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_alert public.rpm_alerts;
  v_settings public.rpm_clinic_settings := private.clinic_settings();
  v_demo boolean;
BEGIN
  SELECT * INTO v_alert FROM public.rpm_alerts WHERE id = p_alert FOR UPDATE;
  IF v_alert.status IS DISTINCT FROM 'open' THEN
    RETURN;
  END IF;

  IF v_alert.level = 'urgent' THEN
    -- At any hour (BR-31). The short steps follow from the team alone, so a real team cannot have them (BR-43).
    SELECT t.is_demo INTO v_demo FROM public.rpm_patients p
      JOIN public.rpm_care_teams t ON t.id = p.care_team_id WHERE p.id = v_alert.patient_id;
    PERFORM private.notify_step(v_alert, 'urgent_nurse', p_now);
    IF p_now >= v_alert.urgent_at + make_interval(mins =>
        CASE WHEN v_demo THEN v_settings.demo_urgent_doctor_minutes ELSE v_settings.urgent_doctor_minutes END) THEN
      PERFORM private.notify_step(v_alert, 'urgent_doctor', p_now);
    END IF;
    IF p_now >= v_alert.urgent_at + make_interval(mins =>
        CASE WHEN v_demo THEN v_settings.demo_urgent_on_call_minutes ELSE v_settings.urgent_on_call_minutes END) THEN
      PERFORM private.notify_step(v_alert, 'urgent_on_call', p_now);
    END IF;
    RETURN;
  END IF;

  -- Review: nobody is disturbed outside working hours (BR-35).
  IF NOT private.is_working_time(p_now) THEN
    RETURN;
  END IF;
  IF private.is_working_time(v_alert.opened_at)
    OR p_now >= private.first_working_at(v_alert.opened_at, v_settings.working_starts) THEN
    PERFORM private.notify_step(v_alert, 'review_nurse', p_now);
  END IF;
  -- Still unacknowledged: the next such time after it opened (BR-36, OQ-14).
  IF p_now >= private.first_working_at(v_alert.opened_at, v_settings.review_doctor_at) THEN
    PERFORM private.notify_step(v_alert, 'review_doctor', p_now);
  END IF;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.remind_owner(p_alert uuid, p_now timestamptz DEFAULT now()) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_alert public.rpm_alerts;
  v_name text;
  v_minutes integer := (private.clinic_settings()).urgent_reminder_minutes;
BEGIN
  SELECT * INTO v_alert FROM public.rpm_alerts WHERE id = p_alert FOR UPDATE;
  IF v_alert.status IS DISTINCT FROM 'acknowledged' OR v_alert.level <> 'urgent'
    OR v_alert.acknowledged_at IS NULL OR p_now < v_alert.acknowledged_at + make_interval(mins => v_minutes)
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
  VALUES (p_alert, v_alert.patient_id, 'reminded', v_alert.level,
    jsonb_build_object('owner', v_name, 'minutes', v_minutes));
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.rpm_engine_tick() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_patient uuid;
  v_alert uuid;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('rpm_engine_tick')) THEN
    RETURN;
  END IF;
  FOR v_patient IN SELECT id FROM public.rpm_patients WHERE onboarded_at IS NOT NULL ORDER BY id LOOP
    PERFORM private.evaluate_watch(v_patient);
    PERFORM private.evaluate_baseline(v_patient);
    PERFORM private.refresh_baselines(v_patient);
    PERFORM private.add_tasks(v_patient);
  END LOOP;
  FOR v_alert IN SELECT id FROM public.rpm_alerts WHERE status = 'open' ORDER BY id LOOP
    PERFORM private.escalate(v_alert);
  END LOOP;
  FOR v_alert IN SELECT id FROM public.rpm_alerts
    WHERE status = 'acknowledged' AND level = 'urgent'
      AND acknowledged_at <= now() - make_interval(mins => (private.clinic_settings()).urgent_reminder_minutes)
    ORDER BY id LOOP
    PERFORM private.remind_owner(v_alert);
  END LOOP;
  INSERT INTO public.rpm_heartbeats DEFAULT VALUES;
  DELETE FROM public.rpm_heartbeats WHERE ticked_at < now() - interval '7 days';
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.add_tasks(p_patient uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
  IF v_data <= now() - make_interval(hours => (private.clinic_settings()).sync_nudge_hours)
    AND NOT EXISTS (SELECT 1 FROM public.rpm_outbox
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
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.rpm_team_metrics() RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  WITH target AS (
    SELECT make_interval(mins => ack_target_minutes) AS within FROM public.rpm_clinic_settings
  ), real AS (
    SELECT a.rule, a.level, a.status, a.outcome, a.opened_at, a.acknowledged_at
    FROM public.rpm_alerts a JOIN public.rpm_patients p ON p.id = a.patient_id
    WHERE NOT p.is_simulated
  )
  SELECT jsonb_build_object(
    'acknowledged', count(acknowledged_at),
    'medianMinutes', percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM acknowledged_at - opened_at) / 60)
      FILTER (WHERE acknowledged_at IS NOT NULL),
    'urgentDue', count(*) FILTER (WHERE level = 'urgent' AND (acknowledged_at IS NOT NULL
      OR (status <> 'resolved' AND opened_at < now() - (SELECT within FROM target)))),
    'urgentInTime', count(*) FILTER (WHERE level = 'urgent'
      AND acknowledged_at <= opened_at + (SELECT within FROM target)),
    'rules', (
      SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.rule), '[]'::jsonb) FROM (
        SELECT rule, count(*) AS resolved, count(*) FILTER (WHERE outcome = 'false_alarm') AS "falseAlarms"
        FROM real WHERE status = 'resolved' GROUP BY rule
      ) r
    )
  )
  FROM real
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.rpm_set_onboarding_item(p_patient_id uuid, p_item text, p_done boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_code text := private.team_patient_code(p_patient_id);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.rpm_lookup_options
      WHERE list = 'checklist_item' AND value = p_item AND is_active) THEN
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
CREATE OR REPLACE FUNCTION public.rpm_finish_onboarding(p_patient_id uuid) RETURNS void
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
    -- Every item the nurse is offered is ticked.
    OR EXISTS (SELECT 1 FROM public.rpm_lookup_options o WHERE o.list = 'checklist_item' AND o.is_active
          AND NOT EXISTS (SELECT 1 FROM public.rpm_onboarding_items i
            WHERE i.patient_id = p_patient_id AND i.item = o.value AND i.done))
  THEN
    RAISE EXCEPTION 'checklist incomplete' USING ERRCODE = 'RP409';
  END IF;
  UPDATE public.rpm_patients SET onboarded_at = now() WHERE id = p_patient_id;
  PERFORM public.rpm_write_audit('Finished patient setup', v_code);
END $$;
--> statement-breakpoint
-- The check-in answers that are red flags (BR-07), from the thresholds in force, so the form warns on the
-- same answers the engine acts on.
CREATE FUNCTION public.rpm_my_red_flags() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT (private.active_thresholds()).rules -> 'redFlags' -> 'breathing' $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_my_red_flags() FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_my_red_flags() TO authenticated;
