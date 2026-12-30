-- The dashboard (FEAT-06): the task list stays true, and the care team's response metrics.

-- As before (BR-14, 15, 17), and a task now closes itself once its reason has gone: watch data arrived
-- again, or the patient checked in.
CREATE OR REPLACE FUNCTION private.add_tasks(p_patient uuid) RETURNS void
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
  ELSIF v_data IS NOT NULL THEN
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
-- Time to acknowledge, from opening to the first acknowledgement (BR-54), and the false-alarm rate of each
-- rule (BR-55). Simulated patients are left out. It runs as the caller, so row-level security limits it to
-- their own care team. An Urgent alert counts against the 10 minutes once it is acknowledged, or once
-- 10 minutes have passed without that.
CREATE FUNCTION public.rpm_team_metrics() RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  WITH real AS (
    SELECT a.rule, a.level, a.status, a.outcome, a.opened_at, a.acknowledged_at
    FROM public.rpm_alerts a JOIN public.rpm_patients p ON p.id = a.patient_id
    WHERE NOT p.is_simulated
  )
  SELECT jsonb_build_object(
    'acknowledged', count(acknowledged_at),
    'medianMinutes', percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM acknowledged_at - opened_at) / 60)
      FILTER (WHERE acknowledged_at IS NOT NULL),
    'urgentDue', count(*) FILTER (WHERE level = 'urgent' AND (acknowledged_at IS NOT NULL
      OR (status <> 'resolved' AND opened_at < now() - interval '10 minutes'))),
    'urgentInTime', count(*) FILTER (WHERE level = 'urgent' AND acknowledged_at <= opened_at + interval '10 minutes'),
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
REVOKE EXECUTE ON FUNCTION public.rpm_team_metrics() FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_team_metrics() TO authenticated;
