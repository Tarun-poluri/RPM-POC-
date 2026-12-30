-- A doctor's limits for one patient (BR-65, BR-66) and the starting baseline (BR-29). Staff only read these
-- tables; every change is made by the two public functions below, which check the doctor and record who did it.
-- The ranges here are the ones in `LIMIT_RULES` and `BASELINE_MEASURES` (src/utils/constant.ts): placeholders,
-- not signed off by a clinician.
REVOKE ALL ON public.rpm_threshold_changes, public.rpm_starting_baselines FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_threshold_changes, public.rpm_starting_baselines TO authenticated;
--> statement-breakpoint
-- The SpO2 below which a patient's own reading is critical: their limit, or the clinic default.
CREATE FUNCTION private.critical_spo2(p_patient uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(
    (SELECT limit_value FROM public.rpm_patient_thresholds WHERE patient_id = p_patient AND rule = 'critical_spo2'),
    ((private.active_thresholds()).rules ->> 'criticalSpo2')::numeric)
$$;
--> statement-breakpoint
-- The signed-in patient's own, so the check-in screen warns at the same value the database uses.
CREATE FUNCTION public.rpm_my_critical_spo2() RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT private.critical_spo2(private.my_patient_id()) $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.mark_checkin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_rules jsonb := (private.active_thresholds()).rules;
BEGIN
  NEW.urgent_reasons := array_remove(ARRAY[
    CASE WHEN v_rules -> 'redFlags' -> 'breathing' ? NEW.breathing::text THEN 'red_flag' END,
    CASE WHEN NEW.spo2 < private.critical_spo2(NEW.patient_id) THEN 'critical_spo2' END
  ], NULL);
  RETURN NEW;
END $$;
--> statement-breakpoint
-- As in 0018, with the patient's own critical SpO2.
CREATE OR REPLACE FUNCTION private.evaluate_checkin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_thresholds public.rpm_threshold_versions := private.active_thresholds();
  v_reason text;
  v_has_review boolean;
  v_own_spo2 boolean := EXISTS (SELECT 1 FROM public.rpm_patient_thresholds
    WHERE patient_id = NEW.patient_id AND rule = 'critical_spo2');
  v_details jsonb := jsonb_build_object(
    'breathing', NEW.breathing, 'phlegmChanged', NEW.phlegm_changed, 'inhalerMore', NEW.inhaler_more,
    'fever', NEW.fever, 'spo2', NEW.spo2, 'byFamily', NEW.by_family,
    'limit', private.critical_spo2(NEW.patient_id));
BEGIN
  PERFORM private.lock_patient(NEW.patient_id);
  -- Looked for before and after the watch rules, which may raise one themselves or open one.
  v_has_review := EXISTS (SELECT 1 FROM public.rpm_alerts
    WHERE patient_id = NEW.patient_id AND status = 'open' AND level = 'review');
  PERFORM private.evaluate_watch(NEW.patient_id);
  IF cardinality(NEW.urgent_reasons) = 0 THEN
    RETURN NULL;
  END IF;
  v_has_review := v_has_review OR EXISTS (SELECT 1 FROM public.rpm_alerts
    WHERE patient_id = NEW.patient_id AND status = 'open' AND level = 'review');

  FOREACH v_reason IN ARRAY NEW.urgent_reasons LOOP
    IF NOT v_has_review OR EXISTS (SELECT 1 FROM public.rpm_alerts
        WHERE patient_id = NEW.patient_id AND rule = v_reason AND status <> 'resolved') THEN
      PERFORM private.open_alert(NEW.patient_id, v_reason, 'urgent', v_thresholds.version,
        CASE WHEN v_reason = 'critical_spo2' AND v_own_spo2 THEN 'patient' ELSE 'clinic' END,
        v_details, NEW.created_at, NEW.created_at);
    END IF;
  END LOOP;
  WITH raised AS (
    UPDATE public.rpm_alerts SET level = 'urgent', updated_at = now()
    WHERE patient_id = NEW.patient_id AND status = 'open' AND level = 'review'
    RETURNING id
  )
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  SELECT id, NEW.patient_id, 'raised', 'urgent', v_details FROM raised;
  RETURN NULL;
END $$;
--> statement-breakpoint
-- Whether a measurement has ever had enough of the patient's own days: 14 days of history (BR-23) and
-- `p_min` values (BR-24). A starting baseline is only for patients who have not.
CREATE FUNCTION private.has_own_history(p_patient uuid, p_column text, p_as_of date, p_window integer, p_min integer)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.rpm_watch_daily WHERE patient_id = p_patient AND day <= p_as_of - p_window)
    AND (SELECT count(*) FROM public.rpm_watch_daily d
          WHERE d.patient_id = p_patient AND d.day < p_as_of AND to_jsonb(d) ->> p_column IS NOT NULL) >= p_min
$$;
--> statement-breakpoint
-- As in 0015. Where the patient's own days give no baseline yet, a doctor's starting value stands in, with
-- the smallest spread and no source days.
CREATE OR REPLACE FUNCTION private.compute_baseline(
  p_patient uuid, p_column text, p_as_of date, p_window integer, p_min integer, p_min_spread numeric,
  OUT median numeric, OUT spread numeric, OUT source_days date[], OUT frozen_since date
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_as_of date;
  v_values numeric[];
BEGIN
  -- An open alert for the measurement holds its baseline where the alert began (BR-28).
  SELECT min((first_window_start AT TIME ZONE 'Asia/Kolkata')::date) INTO frozen_since FROM public.rpm_alerts
    WHERE patient_id = p_patient AND status <> 'resolved' AND rule = ANY(private.measure_rules(p_column));
  v_as_of := least(p_as_of, frozen_since);

  IF EXISTS (SELECT 1 FROM public.rpm_watch_daily WHERE patient_id = p_patient AND day <= v_as_of - p_window)
    AND (SELECT count(*) FROM public.rpm_watch_daily d
          WHERE d.patient_id = p_patient AND d.day >= v_as_of - p_window AND d.day < v_as_of
            AND to_jsonb(d) ->> p_column IS NOT NULL) >= p_min
  THEN
    -- The last valid days, leaving out excluded days (BR-27) and days with an alert for this measurement,
    -- unless it was resolved as a false alarm or device problem (BR-26).
    SELECT array_agg(value), array_agg(day ORDER BY day) INTO v_values, source_days FROM (
      SELECT d.day, (to_jsonb(d) ->> p_column)::numeric AS value
      FROM public.rpm_watch_daily d
      WHERE d.patient_id = p_patient AND d.day < v_as_of AND to_jsonb(d) ->> p_column IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM public.rpm_baseline_exclusions e
          WHERE e.patient_id = p_patient AND e.day = d.day)
        AND NOT EXISTS (SELECT 1 FROM public.rpm_alerts a
          WHERE a.patient_id = p_patient AND a.rule = ANY(private.measure_rules(p_column))
            AND a.outcome IS DISTINCT FROM 'false_alarm'
            AND d.day >= (a.first_window_start AT TIME ZONE 'Asia/Kolkata')::date
            AND (a.status <> 'resolved' OR d.day <= (a.window_end AT TIME ZONE 'Asia/Kolkata')::date))
      ORDER BY d.day DESC LIMIT p_window
    ) usable;
    IF coalesce(cardinality(v_values), 0) >= p_min THEN
      SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY v))::numeric, 2) INTO median
        FROM unnest(v_values) v;
      -- The patient's own spread (BR-25), with a floor so that a very steady patient does not alert on noise.
      SELECT greatest(round((percentile_cont(0.5) WITHIN GROUP (ORDER BY abs(v - median)))::numeric, 2),
          p_min_spread)
        INTO spread FROM unnest(v_values) v;
      RETURN;
    END IF;
  END IF;

  source_days := NULL;
  IF private.has_own_history(p_patient, p_column, v_as_of, p_window, p_min) THEN
    RETURN;
  END IF;
  SELECT s.value INTO median FROM public.rpm_starting_baselines s
    WHERE s.patient_id = p_patient AND s.measure = p_column ORDER BY s.created_at DESC LIMIT 1;
  IF median IS NOT NULL THEN
    spread := p_min_spread;
    source_days := '{}';
  END IF;
END $$;
--> statement-breakpoint
-- As in 0015. A patient's own limit, in the measurement's units, replaces the spreads in the band.
CREATE OR REPLACE FUNCTION private.refresh_baselines(p_patient uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_thresholds public.rpm_threshold_versions := private.active_thresholds();
  v_config jsonb := v_thresholds.rules -> 'baseline';
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_rule record;
  v_column text;
  v_base record;
  v_reach numeric;
BEGIN
  IF v_config IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.rpm_patients WHERE id = p_patient AND onboarded_at IS NOT NULL) THEN
    RETURN;
  END IF;
  PERFORM private.lock_patient(p_patient);

  FOR v_rule IN SELECT key AS name, value AS setting FROM jsonb_each(v_config -> 'rules') LOOP
    v_column := v_rule.setting ->> 'column';
    SELECT * INTO v_base FROM private.compute_baseline(p_patient, v_column, v_today,
      (v_config ->> 'windowDays')::integer, (v_config ->> 'minDays')::integer,
      (v_rule.setting ->> 'minSpread')::numeric);
    IF v_base.median IS NULL THEN
      DELETE FROM public.rpm_baselines WHERE patient_id = p_patient AND measure = v_column;
      CONTINUE;
    END IF;
    v_reach := coalesce(
      (SELECT limit_value FROM public.rpm_patient_thresholds WHERE patient_id = p_patient AND rule = v_rule.name),
      (v_rule.setting ->> 'spreads')::numeric * v_base.spread);
    INSERT INTO public.rpm_baselines AS b
      (patient_id, measure, median, spread, low, high, source_days, frozen_since, threshold_version)
    VALUES (p_patient, v_column, v_base.median, v_base.spread, v_base.median - v_reach, v_base.median + v_reach,
      v_base.source_days, v_base.frozen_since, v_thresholds.version)
    ON CONFLICT (patient_id, measure) DO UPDATE SET
      median = excluded.median, spread = excluded.spread, low = excluded.low, high = excluded.high,
      source_days = excluded.source_days, frozen_since = excluded.frozen_since,
      threshold_version = excluded.threshold_version, computed_at = now()
    WHERE (b.median, b.spread, b.low, b.high, b.source_days, b.frozen_since, b.threshold_version)
      IS DISTINCT FROM (excluded.median, excluded.spread, excluded.low, excluded.high, excluded.source_days,
        excluded.frozen_since, excluded.threshold_version);
  END LOOP;
END $$;
--> statement-breakpoint
-- As in 0015, with the patient's own limit and days.
CREATE OR REPLACE FUNCTION private.evaluate_baseline(p_patient uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_thresholds public.rpm_threshold_versions := private.active_thresholds();
  v_config jsonb := v_thresholds.rules -> 'baseline';
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_rule record;
  v_own public.rpm_patient_thresholds;
  v_column text;
  v_below boolean;
  v_spreads numeric;
  v_days integer;
  v_resolved_to date;
  v_run record;
BEGIN
  IF v_config IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.rpm_patients WHERE id = p_patient AND onboarded_at IS NOT NULL) THEN
    RETURN;
  END IF;
  PERFORM private.lock_patient(p_patient);

  FOR v_rule IN SELECT key AS name, value AS setting FROM jsonb_each(v_config -> 'rules') LOOP
    SELECT * INTO v_own FROM public.rpm_patient_thresholds WHERE patient_id = p_patient AND rule = v_rule.name;
    v_column := v_rule.setting ->> 'column';
    v_below := v_rule.setting ->> 'direction' = 'below';
    v_spreads := (v_rule.setting ->> 'spreads')::numeric;
    v_days := greatest(coalesce(v_own.days, (v_rule.setting ->> 'days')::integer), 2);
    -- Days already answered for by a resolved alert do not fire again.
    SELECT (max(window_end) AT TIME ZONE 'Asia/Kolkata')::date INTO v_resolved_to FROM public.rpm_alerts
      WHERE patient_id = p_patient AND rule = v_rule.name AND status = 'resolved';

    WITH judged AS (
      SELECT d.day, (to_jsonb(d) ->> v_column)::numeric AS value, b.median, b.spread, b.source_days,
        b.median + (CASE WHEN v_below THEN -1 ELSE 1 END) * coalesce(v_own.limit_value, v_spreads * b.spread) AS edge
      FROM public.rpm_watch_daily d
      CROSS JOIN LATERAL private.compute_baseline(p_patient, v_column, d.day,
        (v_config ->> 'windowDays')::integer, (v_config ->> 'minDays')::integer,
        (v_rule.setting ->> 'minSpread')::numeric) b
      WHERE d.patient_id = p_patient
        AND d.day > v_today - (v_thresholds.rules ->> 'lookbackDays')::integer
        AND (v_resolved_to IS NULL OR d.day > v_resolved_to)
    ), outside AS (
      SELECT *, day - (row_number() OVER (ORDER BY day))::integer AS run
      FROM judged
      WHERE CASE WHEN v_below THEN value < edge ELSE value > edge END
    )
    SELECT min(day) AS first_day, max(day) AS last_day,
      jsonb_agg(jsonb_build_object('day', day, 'value', value) ORDER BY day) AS readings,
      (array_agg(median ORDER BY day DESC))[1] AS median,
      (array_agg(spread ORDER BY day DESC))[1] AS spread,
      (array_agg(edge ORDER BY day DESC))[1] AS edge,
      (array_agg(to_jsonb(source_days) ORDER BY day DESC))[1] AS source_days
      INTO v_run
      FROM outside GROUP BY run HAVING count(*) >= v_days ORDER BY max(day) DESC LIMIT 1;
    CONTINUE WHEN NOT FOUND;

    PERFORM private.open_alert(
      p_patient, v_rule.name, 'review', v_thresholds.version,
      CASE WHEN v_own.patient_id IS NULL THEN 'clinic' ELSE 'patient' END,
      jsonb_build_object('limit', v_run.edge, 'direction', v_rule.setting ->> 'direction', 'days', v_days,
        'readings', v_run.readings, 'median', v_run.median, 'spread', v_run.spread,
        'baselineDays', v_run.source_days),
      v_run.first_day::timestamp AT TIME ZONE 'Asia/Kolkata',
      v_run.last_day::timestamp AT TIME ZONE 'Asia/Kolkata');
  END LOOP;
END $$;
--> statement-breakpoint
-- The patient's code, if the caller is a doctor of their care team (BR-66).
CREATE FUNCTION private.doctor_patient_code(p_patient_id uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF private.staff_role() IS DISTINCT FROM 'doctor' THEN
    RAISE EXCEPTION 'doctors only' USING ERRCODE = '42501';
  END IF;
  RETURN private.team_patient_code(p_patient_id);
END $$;
--> statement-breakpoint
-- Each change is {"rule", "useDefault": true} or {"rule", "limit", "days"}. All or nothing, with one reason.
-- An alert already open keeps what it says (OQ-20); the next engine tick judges with the new limits.
CREATE FUNCTION public.rpm_set_patient_limits(p_patient_id uuid, p_changes jsonb, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_code text := private.doctor_patient_code(p_patient_id);
  v_me uuid := private.staff_id();
  v_lookback integer := ((private.active_thresholds()).rules ->> 'lookbackDays')::integer;
  v_change jsonb;
  v_rule text;
  v_limit numeric;
  v_days integer;
  v_min numeric;
  v_max numeric;
  v_changed boolean := false;
BEGIN
  IF coalesce(length(btrim(p_reason)), 0) NOT BETWEEN 1 AND 200 OR jsonb_typeof(p_changes) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'invalid changes or reason' USING ERRCODE = '22023';
  END IF;
  PERFORM private.lock_patient(p_patient_id);

  FOR v_change IN SELECT value FROM jsonb_array_elements(p_changes) LOOP
    v_rule := v_change ->> 'rule';
    SELECT low, high INTO v_min, v_max FROM (VALUES
      ('watch_spo2', 70, 99), ('watch_resting_hr', 50, 180), ('watch_breathing_rate', 10, 40),
      ('critical_spo2', 70, 95), ('baseline_spo2', 1, 15), ('baseline_resting_hr', 3, 60),
      ('baseline_breathing_rate', 1, 20), ('baseline_sleep', 30, 360)
    ) AS ranges(name, low, high) WHERE name = v_rule;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'unknown rule' USING ERRCODE = '22023';
    END IF;

    IF v_change ->> 'useDefault' = 'true' THEN
      DELETE FROM public.rpm_patient_thresholds WHERE patient_id = p_patient_id AND rule = v_rule;
      IF NOT FOUND THEN
        CONTINUE;
      END IF;
      v_limit := NULL;
      v_days := NULL;
    ELSE
      v_limit := (v_change ->> 'limit')::numeric;
      v_days := CASE WHEN v_rule = 'critical_spo2' THEN NULL ELSE (v_change ->> 'days')::integer END;
      -- More days than the rules look back over could never fire.
      IF v_limit IS NULL OR v_limit NOT BETWEEN v_min AND v_max
        OR (v_rule <> 'critical_spo2' AND (v_days IS NULL OR v_days NOT BETWEEN 2 AND v_lookback)) THEN
        RAISE EXCEPTION 'limit out of range' USING ERRCODE = '22023';
      END IF;
      IF EXISTS (SELECT 1 FROM public.rpm_patient_thresholds WHERE patient_id = p_patient_id AND rule = v_rule
          AND limit_value = v_limit AND days IS NOT DISTINCT FROM v_days) THEN
        CONTINUE;
      END IF;
      INSERT INTO public.rpm_patient_thresholds (patient_id, rule, limit_value, days, reason, set_by)
      VALUES (p_patient_id, v_rule, v_limit, v_days, btrim(p_reason), v_me)
      ON CONFLICT (patient_id, rule) DO UPDATE SET limit_value = excluded.limit_value, days = excluded.days,
        reason = excluded.reason, set_by = excluded.set_by, created_at = now();
    END IF;

    INSERT INTO public.rpm_threshold_changes (patient_id, rule, limit_value, days, reason, changed_by)
    VALUES (p_patient_id, v_rule, v_limit, v_days, btrim(p_reason), v_me);
    -- The reason is patient information, so it stays out of the audit log.
    PERFORM public.rpm_write_audit('Changed alert limit ' || v_rule || ' (reason recorded)', v_code);
    v_changed := true;
  END LOOP;

  IF NOT v_changed THEN
    RAISE EXCEPTION 'nothing to change' USING ERRCODE = 'RP430';
  END IF;
  PERFORM private.refresh_baselines(p_patient_id);
END $$;
--> statement-breakpoint
CREATE FUNCTION public.rpm_set_starting_baseline(p_patient_id uuid, p_measure text, p_value numeric, p_reason text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_code text := private.doctor_patient_code(p_patient_id);
  v_config jsonb := (private.active_thresholds()).rules -> 'baseline';
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_min numeric;
  v_max numeric;
BEGIN
  SELECT low, high INTO v_min, v_max FROM (VALUES
    ('spo2_overnight', 70, 100), ('resting_hr', 30, 180), ('breathing_rate', 5, 40), ('sleep_minutes', 60, 900)
  ) AS ranges(name, low, high) WHERE name = p_measure;
  IF v_min IS NULL OR p_value IS NULL OR p_value NOT BETWEEN v_min AND v_max
    OR coalesce(length(btrim(p_reason)), 0) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'invalid value or reason' USING ERRCODE = '22023';
  END IF;
  PERFORM private.lock_patient(p_patient_id);
  IF private.has_own_history(p_patient_id, p_measure, v_today, (v_config ->> 'windowDays')::integer,
      (v_config ->> 'minDays')::integer) THEN
    RAISE EXCEPTION 'own baseline in use' USING ERRCODE = 'RP432';
  END IF;
  -- A baseline does not move while an alert for its measurement is open (BR-28).
  IF EXISTS (SELECT 1 FROM public.rpm_baselines
      WHERE patient_id = p_patient_id AND measure = p_measure AND frozen_since IS NOT NULL) THEN
    RAISE EXCEPTION 'baseline frozen' USING ERRCODE = 'RP431';
  END IF;
  INSERT INTO public.rpm_starting_baselines (patient_id, measure, value, reason, set_by)
  VALUES (p_patient_id, p_measure, p_value, btrim(p_reason), private.staff_id());
  PERFORM public.rpm_write_audit('Entered a starting baseline for ' || p_measure, v_code);
  PERFORM private.refresh_baselines(p_patient_id);
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.critical_spo2(uuid), private.has_own_history(uuid, text, date, integer, integer),
  private.doctor_patient_code(uuid) FROM public, anon, authenticated;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_my_critical_spo2(), public.rpm_set_patient_limits(uuid, jsonb, text),
  public.rpm_set_starting_baseline(uuid, text, numeric, text) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_my_critical_spo2(), public.rpm_set_patient_limits(uuid, jsonb, text),
  public.rpm_set_starting_baseline(uuid, text, numeric, text) TO authenticated;
