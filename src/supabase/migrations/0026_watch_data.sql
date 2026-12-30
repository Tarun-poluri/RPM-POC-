-- Watch data (FEAT-01; BR-01 to 05, 13, 14, 103). The webhook checks the sender's signature, then stores
-- each event through the one function below, which only the server's service role may call.
REVOKE ALL ON public.rpm_inbound_events FROM anon, authenticated;
--> statement-breakpoint
-- An event counts once (BR-02). Data is taken only while the watch is linked (BR-103). A reading belongs to
-- the India day it was recorded on, however late it arrives (BR-03). Only Garmin gives heart rate, SpO2,
-- breathing and sleep; any other brand gives steps alone, so it can never feed a rule or a baseline (BR-05).
CREATE FUNCTION public.rpm_ingest_watch_event(
  p_event_id text, p_type text, p_user text, p_source text, p_recorded_at timestamptz, p_values jsonb,
  p_payload jsonb
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_patient uuid;
  v_link public.rpm_watch_links;
  v_day date := (p_recorded_at AT TIME ZONE 'Asia/Kolkata')::date;
  v_values jsonb := p_values;
  v_newer boolean;
BEGIN
  SELECT id INTO v_patient FROM public.rpm_patients WHERE code = p_user;
  IF v_patient IS NOT NULL THEN
    PERFORM private.lock_patient(v_patient);
    SELECT * INTO v_link FROM public.rpm_watch_links WHERE patient_id = v_patient FOR UPDATE;
  END IF;

  INSERT INTO public.rpm_inbound_events (sender_event_id, patient_id, kind, recorded_at, payload)
  VALUES (p_event_id, v_patient, p_type, p_recorded_at, CASE WHEN v_link.linked THEN p_payload END)
  ON CONFLICT (sender_event_id) DO NOTHING;
  IF NOT FOUND THEN
    RETURN 'duplicate';
  END IF;
  IF v_link.linked IS NOT TRUE THEN
    RETURN 'ignored';
  END IF;

  IF p_type = 'connection_revoked' THEN
    -- A late notice about an earlier link does not undo a newer one.
    IF p_recorded_at < v_link.linked_at THEN
      RETURN 'ignored';
    END IF;
    UPDATE public.rpm_watch_links SET linked = false, unlinked_at = now() WHERE patient_id = v_patient;
    RETURN 'revoked';
  END IF;

  IF p_source IS DISTINCT FROM 'garmin' THEN
    v_values := jsonb_build_object('steps', p_values -> 'steps');
  END IF;
  -- An event recorded earlier than one already stored for that day only fills what is still empty.
  v_newer := NOT EXISTS (SELECT 1 FROM public.rpm_inbound_events
    WHERE patient_id = v_patient AND kind = 'daily_summary' AND payload IS NOT NULL
      AND recorded_at > p_recorded_at AND (recorded_at AT TIME ZONE 'Asia/Kolkata')::date = v_day);

  IF jsonb_strip_nulls(v_values) <> '{}'::jsonb THEN
    INSERT INTO public.rpm_watch_daily AS d
      (patient_id, day, resting_hr, spo2_overnight, breathing_rate, sleep_minutes, steps)
    VALUES (v_patient, v_day, (v_values ->> 'resting_hr')::smallint, (v_values ->> 'spo2_overnight')::smallint,
      (v_values ->> 'breathing_rate')::smallint, (v_values ->> 'sleep_minutes')::smallint,
      (v_values ->> 'steps')::integer)
    ON CONFLICT (patient_id, day) DO UPDATE SET
      resting_hr = CASE WHEN v_newer THEN coalesce(excluded.resting_hr, d.resting_hr)
        ELSE coalesce(d.resting_hr, excluded.resting_hr) END,
      spo2_overnight = CASE WHEN v_newer THEN coalesce(excluded.spo2_overnight, d.spo2_overnight)
        ELSE coalesce(d.spo2_overnight, excluded.spo2_overnight) END,
      breathing_rate = CASE WHEN v_newer THEN coalesce(excluded.breathing_rate, d.breathing_rate)
        ELSE coalesce(d.breathing_rate, excluded.breathing_rate) END,
      sleep_minutes = CASE WHEN v_newer THEN coalesce(excluded.sleep_minutes, d.sleep_minutes)
        ELSE coalesce(d.sleep_minutes, excluded.sleep_minutes) END,
      steps = CASE WHEN v_newer THEN coalesce(excluded.steps, d.steps) ELSE coalesce(d.steps, excluded.steps) END;
  END IF;

  -- When data last arrived, which is what the sync nudge and the data gap count from.
  UPDATE public.rpm_watch_links SET last_synced_at = now() WHERE patient_id = v_patient;
  RETURN 'stored';
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_ingest_watch_event(text, text, text, text, timestamptz, jsonb, jsonb)
  FROM public, anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_ingest_watch_event(text, text, text, text, timestamptz, jsonb, jsonb)
  TO service_role;
--> statement-breakpoint
-- As before (BR-14, 15, 17), with a sync nudge after 12 hours without watch data (BR-13), once for each
-- gap. Data is counted from when it arrived; days stored some other way count to their end. A watch that
-- is not linked is "Not linked", not a gap, so its data-gap task closes (BR-04).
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
  IF v_data <= now() - interval '12 hours' AND NOT EXISTS (SELECT 1 FROM public.rpm_outbox
      WHERE patient_id = p_patient AND kind = 'sync_nudge' AND created_at > v_data) THEN
    INSERT INTO public.rpm_outbox (patient_id, patient_code, channel, kind, body, status)
    VALUES (p_patient, v_code, 'whatsapp', 'sync_nudge',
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
