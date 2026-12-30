-- The alert engine (BR-07-12, 14-17, 19-21, 61). Staff only read these tables; every write is made by
-- the functions below, which run inside the database.
REVOKE ALL ON public.rpm_threshold_versions, public.rpm_patient_thresholds, public.rpm_alerts,
  public.rpm_alert_events, public.rpm_tasks, public.rpm_heartbeats FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_threshold_versions, public.rpm_patient_thresholds, public.rpm_alerts,
  public.rpm_alert_events, public.rpm_tasks, public.rpm_heartbeats TO authenticated;
--> statement-breakpoint
-- The newest version. Failing loudly is safer than saving a check-in that no rule has looked at.
CREATE FUNCTION private.active_thresholds() RETURNS public.rpm_threshold_versions
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_row public.rpm_threshold_versions;
BEGIN
  SELECT * INTO v_row FROM public.rpm_threshold_versions ORDER BY version DESC LIMIT 1;
  IF v_row.version IS NULL THEN
    RAISE EXCEPTION 'no thresholds version: run the seed';
  END IF;
  RETURN v_row;
END $$;
--> statement-breakpoint
-- One rule run at a time for a patient, so two breaches cannot open two alerts.
CREATE FUNCTION private.lock_patient(p_patient uuid) RETURNS void
LANGUAGE sql SET search_path = '' AS
$$ SELECT pg_advisory_xact_lock(hashtextextended(p_patient::text, 0)) $$;
--> statement-breakpoint
-- Opens the alert for a rule, or updates the one not yet resolved (BR-16). A level is never lowered.
-- Running it again with the same readings changes nothing.
CREATE FUNCTION private.open_alert(
  p_patient uuid, p_rule text, p_level public.rpm_alert_level, p_version integer, p_source text,
  p_details jsonb, p_start timestamptz, p_end timestamptz
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_alert public.rpm_alerts;
  v_id uuid;
  v_raised boolean;
BEGIN
  SELECT * INTO v_alert FROM public.rpm_alerts
    WHERE patient_id = p_patient AND rule = p_rule AND status <> 'resolved' FOR UPDATE;
  IF v_alert.id IS NULL THEN
    INSERT INTO public.rpm_alerts
      (patient_id, rule, level, threshold_version, threshold_source, details, window_start, window_end)
    VALUES (p_patient, p_rule, p_level, p_version, p_source, p_details, p_start, p_end)
    RETURNING id INTO v_id;
    INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
    VALUES (v_id, p_patient, 'opened', p_level, p_details);
    RETURN;
  END IF;
  v_raised := p_level > v_alert.level;
  IF NOT v_raised AND p_end <= v_alert.window_end THEN
    RETURN;
  END IF;
  UPDATE public.rpm_alerts SET
    level = greatest(level, p_level),
    threshold_version = p_version,
    threshold_source = p_source,
    details = p_details,
    window_start = CASE WHEN p_start <= window_end + interval '1 day' THEN least(window_start, p_start)
      ELSE p_start END,
    window_end = greatest(window_end, p_end),
    updated_at = now()
  WHERE id = v_alert.id;
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  VALUES (v_alert.id, p_patient, CASE WHEN v_raised THEN 'raised' ELSE 'updated' END,
    greatest(v_alert.level, p_level), p_details);
END $$;
--> statement-breakpoint
-- Watch limits, on the daily values, by the day they were recorded (BR-03). It takes at least two days
-- in a row to fire (BR-11, BR-12). Watch values alone are Review; low SpO2 is Urgent only when the
-- patient also reported a symptom in those days or the day after (BR-09, BR-10).
CREATE FUNCTION private.evaluate_watch(p_patient uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_thresholds public.rpm_threshold_versions := private.active_thresholds();
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_rule record;
  v_own public.rpm_patient_thresholds;
  v_limit numeric;
  v_days integer;
  v_resolved_to date;
  v_start date;
  v_end date;
  v_readings jsonb;
  v_symptom timestamptz;
BEGIN
  -- A patient still being set up is not monitored yet.
  IF NOT EXISTS (SELECT 1 FROM public.rpm_patients WHERE id = p_patient AND onboarded_at IS NOT NULL) THEN
    RETURN;
  END IF;
  PERFORM private.lock_patient(p_patient);

  FOR v_rule IN SELECT key AS name, value AS setting FROM jsonb_each(v_thresholds.rules -> 'watch') LOOP
    SELECT * INTO v_own FROM public.rpm_patient_thresholds WHERE patient_id = p_patient AND rule = v_rule.name;
    v_limit := coalesce(v_own.limit_value, (v_rule.setting ->> 'limit')::numeric);
    v_days := greatest(coalesce(v_own.days, (v_rule.setting ->> 'days')::integer), 2);
    -- Days already answered for by a resolved alert do not fire again.
    SELECT (max(window_end) AT TIME ZONE 'Asia/Kolkata')::date INTO v_resolved_to FROM public.rpm_alerts
      WHERE patient_id = p_patient AND rule = v_rule.name AND status = 'resolved';

    WITH readings AS (
      SELECT d.day, (CASE v_rule.setting ->> 'column'
          WHEN 'spo2_overnight' THEN d.spo2_overnight
          WHEN 'resting_hr' THEN d.resting_hr
          WHEN 'breathing_rate' THEN d.breathing_rate
        END)::numeric AS value
      FROM public.rpm_watch_daily d
      WHERE d.patient_id = p_patient
        AND d.day > v_today - (v_thresholds.rules ->> 'lookbackDays')::integer
        AND (v_resolved_to IS NULL OR d.day > v_resolved_to)
    ), outside AS (
      SELECT day, value, day - (row_number() OVER (ORDER BY day))::integer AS run
      FROM readings
      WHERE CASE v_rule.setting ->> 'direction' WHEN 'below' THEN value < v_limit ELSE value > v_limit END
    )
    SELECT min(day), max(day), jsonb_agg(jsonb_build_object('day', day, 'value', value) ORDER BY day)
      INTO v_start, v_end, v_readings
      FROM outside GROUP BY run HAVING count(*) >= v_days ORDER BY max(day) DESC LIMIT 1;
    CONTINUE WHEN v_start IS NULL;

    v_symptom := NULL;
    IF v_rule.name = 'watch_spo2' THEN
      SELECT max(created_at) INTO v_symptom FROM public.rpm_checkins
      WHERE patient_id = p_patient
        AND (breathing <> 'same' OR phlegm_changed OR inhaler_more OR fever)
        AND created_at >= v_start::timestamp AT TIME ZONE 'Asia/Kolkata'
        AND created_at < (v_end + 2)::timestamp AT TIME ZONE 'Asia/Kolkata';
    END IF;

    PERFORM private.open_alert(
      p_patient, v_rule.name,
      (CASE WHEN v_symptom IS NULL THEN 'review' ELSE 'urgent' END)::public.rpm_alert_level,
      v_thresholds.version,
      CASE WHEN v_own.patient_id IS NULL THEN 'clinic' ELSE 'patient' END,
      jsonb_build_object('limit', v_limit, 'direction', v_rule.setting ->> 'direction', 'days', v_days,
        'readings', v_readings, 'symptomAt', v_symptom),
      v_start::timestamp AT TIME ZONE 'Asia/Kolkata',
      v_end::timestamp AT TIME ZONE 'Asia/Kolkata');
  END LOOP;
END $$;
--> statement-breakpoint
-- Marks an urgent check-in before it is saved, so the patient is told at once (BR-61). Whatever the
-- sender put in the column is replaced.
CREATE FUNCTION private.mark_checkin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_rules jsonb := (private.active_thresholds()).rules;
BEGIN
  NEW.urgent_reasons := array_remove(ARRAY[
    CASE WHEN v_rules -> 'redFlags' -> 'breathing' ? NEW.breathing::text THEN 'red_flag' END,
    CASE WHEN NEW.spo2 < (v_rules ->> 'criticalSpo2')::integer THEN 'critical_spo2' END
  ], NULL);
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_checkins_mark BEFORE INSERT ON public.rpm_checkins
  FOR EACH ROW EXECUTE FUNCTION private.mark_checkin();
--> statement-breakpoint
-- The check-in rules, in the same transaction as the check-in (BR-07, 08, 09, 19).
CREATE FUNCTION private.evaluate_checkin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_thresholds public.rpm_threshold_versions := private.active_thresholds();
  v_reason text;
  v_details jsonb := jsonb_build_object(
    'breathing', NEW.breathing, 'phlegmChanged', NEW.phlegm_changed, 'inhalerMore', NEW.inhaler_more,
    'fever', NEW.fever, 'spo2', NEW.spo2, 'byFamily', NEW.by_family,
    'limit', (v_thresholds.rules ->> 'criticalSpo2')::integer);
BEGIN
  PERFORM private.lock_patient(NEW.patient_id);
  FOREACH v_reason IN ARRAY NEW.urgent_reasons LOOP
    PERFORM private.open_alert(NEW.patient_id, v_reason, 'urgent', v_thresholds.version, 'clinic',
      v_details, NEW.created_at, NEW.created_at);
  END LOOP;
  PERFORM private.evaluate_watch(NEW.patient_id);
  -- An urgent answer raises whatever is waiting for review.
  IF cardinality(NEW.urgent_reasons) > 0 THEN
    WITH raised AS (
      UPDATE public.rpm_alerts SET level = 'urgent', updated_at = now()
      WHERE patient_id = NEW.patient_id AND status <> 'resolved' AND level = 'review'
      RETURNING id
    )
    INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
    SELECT id, NEW.patient_id, 'raised', 'urgent', v_details FROM raised;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_checkins_evaluate AFTER INSERT ON public.rpm_checkins
  FOR EACH ROW EXECUTE FUNCTION private.evaluate_checkin();
--> statement-breakpoint
-- Nurse tasks: no watch data for a day (BR-14, 15) and two missed check-in days in a row (BR-17).
CREATE FUNCTION private.add_tasks(p_patient uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_rules jsonb := (private.active_thresholds()).rules;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_onboarded date;
  v_data timestamptz;
  v_since date;
BEGIN
  SELECT (onboarded_at AT TIME ZONE 'Asia/Kolkata')::date INTO v_onboarded
    FROM public.rpm_patients WHERE id = p_patient;
  IF v_onboarded IS NULL THEN
    RETURN;
  END IF;

  -- A day's values cover it up to its end. A watch that is not linked is "Not linked", not a gap (BR-04).
  SELECT greatest(w.last_synced_at, w.linked_at,
      (SELECT (max(day) + 1)::timestamp AT TIME ZONE 'Asia/Kolkata' FROM public.rpm_watch_daily
        WHERE patient_id = p_patient))
    INTO v_data FROM public.rpm_watch_links w WHERE w.patient_id = p_patient AND w.linked;
  IF v_data <= now() - make_interval(hours => (v_rules ->> 'dataGapHours')::integer) THEN
    INSERT INTO public.rpm_tasks (patient_id, kind, since)
    VALUES (p_patient, 'data_gap', (v_data AT TIME ZONE 'Asia/Kolkata')::date)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Whole days missed, after the last check-in or the day setup finished. Today is not over yet.
  SELECT greatest(v_onboarded, (max(created_at) AT TIME ZONE 'Asia/Kolkata')::date) INTO v_since
    FROM public.rpm_checkins WHERE patient_id = p_patient;
  IF v_today - v_since - 1 >= (v_rules ->> 'missedCheckinDays')::integer THEN
    INSERT INTO public.rpm_tasks (patient_id, kind, since) VALUES (p_patient, 'missed_checkins', v_since)
    ON CONFLICT DO NOTHING;
  END IF;
END $$;
--> statement-breakpoint
-- Run by pg_cron every 30 seconds. Every step can be repeated without a second alert or task.
CREATE FUNCTION public.rpm_engine_tick() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_patient uuid;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('rpm_engine_tick')) THEN
    RETURN;
  END IF;
  FOR v_patient IN SELECT id FROM public.rpm_patients WHERE onboarded_at IS NOT NULL ORDER BY id LOOP
    PERFORM private.evaluate_watch(v_patient);
    PERFORM private.add_tasks(v_patient);
  END LOOP;
  INSERT INTO public.rpm_heartbeats DEFAULT VALUES;
  DELETE FROM public.rpm_heartbeats WHERE ticked_at < now() - interval '7 days';
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.active_thresholds(), private.lock_patient(uuid),
  private.open_alert(uuid, text, public.rpm_alert_level, integer, text, jsonb, timestamptz, timestamptz),
  private.evaluate_watch(uuid), private.mark_checkin(), private.evaluate_checkin(), private.add_tasks(uuid),
  public.rpm_engine_tick() FROM public, anon, authenticated;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
--> statement-breakpoint
SELECT cron.schedule('rpm-engine-tick', '30 seconds', 'SELECT public.rpm_engine_tick()');
--> statement-breakpoint
-- pg_cron keeps a row for every run.
SELECT cron.schedule('rpm-engine-tidy', '17 2 * * *', $$
  DELETE FROM cron.job_run_details WHERE end_time < now() - interval '1 day'
    AND jobid IN (SELECT jobid FROM cron.job WHERE jobname = 'rpm-engine-tick')
$$);
