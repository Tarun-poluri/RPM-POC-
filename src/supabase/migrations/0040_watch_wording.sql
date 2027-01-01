-- The clinic may use any fitness watch, so no wording names one brand. Item keys stay as they were.
UPDATE public.rpm_lookup_options SET label = 'Phone runs the watch''s app' WHERE list = 'checklist_item' AND value = 'garmin_phone';
--> statement-breakpoint
UPDATE public.rpm_lookup_options SET label = 'Watch app account created' WHERE list = 'checklist_item' AND value = 'garmin_account';
--> statement-breakpoint
UPDATE public.rpm_lookup_options SET label = 'Watch paired with its phone app' WHERE list = 'checklist_item' AND value = 'watch_paired';
--> statement-breakpoint
UPDATE public.rpm_lookup_options SET label = 'Battery optimisation turned off for the watch app' WHERE list = 'checklist_item' AND value = 'battery_off';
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
      'RPM: please open your fitness watch app to sync your watch. Patient code ' || v_code || '.', 'test_mode');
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
