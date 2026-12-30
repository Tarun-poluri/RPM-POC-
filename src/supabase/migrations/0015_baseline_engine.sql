-- The personal baseline (BR-12, 22-28, 30). Staff only read these tables; every write is made by the
-- functions below, which run inside the database.
REVOKE ALL ON public.rpm_baselines, public.rpm_baseline_exclusions FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_baselines, public.rpm_baseline_exclusions TO authenticated;
--> statement-breakpoint
CREATE FUNCTION private.keep_first_window_start() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.first_window_start := NEW.window_start;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_alerts_first_window BEFORE INSERT ON public.rpm_alerts
  FOR EACH ROW EXECUTE FUNCTION private.keep_first_window_start();
--> statement-breakpoint
UPDATE public.rpm_alerts SET first_window_start = window_start WHERE first_window_start IS NULL;
--> statement-breakpoint
-- The alert rules that are about one watch measurement.
CREATE FUNCTION private.measure_rules(p_column text) RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_column
    WHEN 'spo2_overnight' THEN ARRAY['watch_spo2', 'baseline_spo2', 'critical_spo2']
    WHEN 'resting_hr' THEN ARRAY['watch_resting_hr', 'baseline_resting_hr']
    WHEN 'breathing_rate' THEN ARRAY['watch_breathing_rate', 'baseline_breathing_rate']
    WHEN 'sleep_minutes' THEN ARRAY['baseline_sleep']
  END
$$;
--> statement-breakpoint
-- One measurement's baseline as it stands for the day `p_as_of`, from the days before it. `median` is null
-- while there is no baseline: fewer than `windowDays` of history (BR-23), or too few valid days (BR-24).
CREATE FUNCTION private.compute_baseline(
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

  IF NOT EXISTS (SELECT 1 FROM public.rpm_watch_daily WHERE patient_id = p_patient AND day <= v_as_of - p_window)
    OR (SELECT count(*) FROM public.rpm_watch_daily d
          WHERE d.patient_id = p_patient AND d.day >= v_as_of - p_window AND d.day < v_as_of
            AND to_jsonb(d) ->> p_column IS NOT NULL) < p_min
  THEN
    RETURN;
  END IF;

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
  IF coalesce(cardinality(v_values), 0) < p_min THEN
    source_days := NULL;
    RETURN;
  END IF;

  SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY v))::numeric, 2) INTO median FROM unnest(v_values) v;
  -- The patient's own spread (BR-25), with a floor so that a very steady patient does not alert on noise.
  SELECT greatest(round((percentile_cont(0.5) WITHIN GROUP (ORDER BY abs(v - median)))::numeric, 2), p_min_spread)
    INTO spread FROM unnest(v_values) v;
END $$;
--> statement-breakpoint
-- Stores today's baseline of each measurement, with the days it came from (BR-30).
CREATE FUNCTION private.refresh_baselines(p_patient uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_thresholds public.rpm_threshold_versions := private.active_thresholds();
  v_config jsonb := v_thresholds.rules -> 'baseline';
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_rule jsonb;
  v_column text;
  v_base record;
  v_reach numeric;
BEGIN
  IF v_config IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.rpm_patients WHERE id = p_patient AND onboarded_at IS NOT NULL) THEN
    RETURN;
  END IF;
  PERFORM private.lock_patient(p_patient);

  FOR v_rule IN SELECT value FROM jsonb_each(v_config -> 'rules') LOOP
    v_column := v_rule ->> 'column';
    SELECT * INTO v_base FROM private.compute_baseline(p_patient, v_column, v_today,
      (v_config ->> 'windowDays')::integer, (v_config ->> 'minDays')::integer, (v_rule ->> 'minSpread')::numeric);
    IF v_base.median IS NULL THEN
      DELETE FROM public.rpm_baselines WHERE patient_id = p_patient AND measure = v_column;
      CONTINUE;
    END IF;
    v_reach := (v_rule ->> 'spreads')::numeric * v_base.spread;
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
-- "Far from baseline" on enough days in a row is a Review alert, never Urgent (BR-10, 11, 12). Each day is
-- judged against the baseline of the days before it.
CREATE FUNCTION private.evaluate_baseline(p_patient uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_thresholds public.rpm_threshold_versions := private.active_thresholds();
  v_config jsonb := v_thresholds.rules -> 'baseline';
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_rule record;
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
    v_column := v_rule.setting ->> 'column';
    v_below := v_rule.setting ->> 'direction' = 'below';
    v_spreads := (v_rule.setting ->> 'spreads')::numeric;
    v_days := greatest((v_rule.setting ->> 'days')::integer, 2);
    -- Days already answered for by a resolved alert do not fire again.
    SELECT (max(window_end) AT TIME ZONE 'Asia/Kolkata')::date INTO v_resolved_to FROM public.rpm_alerts
      WHERE patient_id = p_patient AND rule = v_rule.name AND status = 'resolved';

    WITH judged AS (
      SELECT d.day, (to_jsonb(d) ->> v_column)::numeric AS value, b.median, b.spread, b.source_days,
        b.median + (CASE WHEN v_below THEN -1 ELSE 1 END) * v_spreads * b.spread AS edge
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
      p_patient, v_rule.name, 'review', v_thresholds.version, 'clinic',
      jsonb_build_object('limit', v_run.edge, 'direction', v_rule.setting ->> 'direction', 'days', v_days,
        'readings', v_run.readings, 'median', v_run.median, 'spread', v_run.spread,
        'baselineDays', v_run.source_days),
      v_run.first_day::timestamp AT TIME ZONE 'Asia/Kolkata',
      v_run.last_day::timestamp AT TIME ZONE 'Asia/Kolkata');
  END LOOP;
END $$;
--> statement-breakpoint
-- A nurse or doctor leaves days out of the baseline, such as a known illness or a hospital stay (BR-27).
CREATE FUNCTION public.rpm_exclude_baseline_days(p_patient_id uuid, p_from date, p_to date, p_reason text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_code text := private.team_patient_code(p_patient_id);
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from >= 31
    OR p_to > (now() AT TIME ZONE 'Asia/Kolkata')::date
    OR coalesce(length(btrim(p_reason)), 0) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'invalid days or reason' USING ERRCODE = '22023';
  END IF;
  PERFORM private.lock_patient(p_patient_id);
  INSERT INTO public.rpm_baseline_exclusions (patient_id, day, reason, excluded_by)
  SELECT p_patient_id, p_from + n, btrim(p_reason), private.staff_id() FROM generate_series(0, p_to - p_from) n
  ON CONFLICT DO NOTHING;
  -- The reason is patient information, so it stays out of the audit log.
  PERFORM public.rpm_write_audit('Excluded days from baseline', v_code);
  PERFORM private.refresh_baselines(p_patient_id);
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.rpm_engine_tick() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_patient uuid;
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
  INSERT INTO public.rpm_heartbeats DEFAULT VALUES;
  DELETE FROM public.rpm_heartbeats WHERE ticked_at < now() - interval '7 days';
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.keep_first_window_start(), private.measure_rules(text),
  private.compute_baseline(uuid, text, date, integer, integer, numeric), private.refresh_baselines(uuid),
  private.evaluate_baseline(uuid) FROM public, anon, authenticated;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_exclude_baseline_days(uuid, date, date, text) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_exclude_baseline_days(uuid, date, date, text) TO authenticated;
