-- System health and failed messages (FEAT-16, BR-42, 98). The platform admin gets counts, times and patient
-- codes through the functions below, never a row of a clinical table: a message's text, kind and recipient
-- stay out, as they say how serious an alert was.
REVOKE ALL ON public.rpm_engine_alarms FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_engine_alarms TO authenticated;
--> statement-breakpoint
-- No heartbeat for 2 minutes is recorded once per gap (BR-98). No provider is connected, so the dev team is
-- not told: the row says test mode. It runs in the same database as the engine, so it catches a failing or
-- unscheduled tick, not a stopped database or scheduler. `p_now` is there for the tests.
CREATE FUNCTION private.check_heartbeat(p_now timestamptz DEFAULT now()) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_last timestamptz := (SELECT max(ticked_at) FROM public.rpm_heartbeats);
BEGIN
  IF v_last IS NULL OR v_last < p_now - interval '2 minutes' THEN
    INSERT INTO public.rpm_engine_alarms (last_tick_at, raised_at) VALUES (v_last, p_now) ON CONFLICT DO NOTHING;
  END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION public.rpm_platform_status() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF coalesce(private.staff_role(), '') <> 'platform_admin' THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'lastTickAt', (SELECT max(ticked_at) FROM public.rpm_heartbeats),
    'lastAlarmAt', (SELECT max(raised_at) FROM public.rpm_engine_alarms),
    'channels', (SELECT coalesce(jsonb_object_agg(c.channel,
        jsonb_build_object('recorded', c.recorded, 'failed', c.failed)), '{}'::jsonb)
      FROM (SELECT channel,
          count(*) FILTER (WHERE status = 'test_mode' AND created_at > now() - interval '24 hours') AS recorded,
          count(*) FILTER (WHERE status = 'failed') AS failed
        FROM public.rpm_outbox GROUP BY channel) c),
    'queued', (SELECT count(*) FROM public.rpm_outbox WHERE status = 'queued'),
    'oldestQueuedAt', (SELECT min(created_at) FROM public.rpm_outbox WHERE status = 'queued'),
    'linkedWatches', (SELECT count(*) FROM public.rpm_watch_links WHERE linked),
    'recentlySynced', (SELECT count(*) FROM public.rpm_watch_links
      WHERE linked AND last_synced_at > now() - interval '24 hours'),
    'lastEventAt', (SELECT max(received_at) FROM public.rpm_inbound_events));
END $$;
--> statement-breakpoint
-- The newest failed messages, by patient code alone (BR-42, FEAT-16 3).
CREATE FUNCTION public.rpm_failed_messages()
RETURNS TABLE (id uuid, patient_code text, channel text, attempts integer, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF coalesce(private.staff_role(), '') <> 'platform_admin' THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT o.id, o.patient_code, o.channel, o.attempts, o.created_at
    FROM public.rpm_outbox o WHERE o.status = 'failed' ORDER BY o.created_at DESC, o.id LIMIT 100;
END $$;
--> statement-breakpoint
-- Sends a failed message through the adapter again (FEAT-16 6). The adapter only records, so the message
-- becomes test mode, never sent.
CREATE FUNCTION public.rpm_retry_message(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_code text;
BEGIN
  IF coalesce(private.staff_role(), '') <> 'platform_admin' THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.rpm_outbox SET status = 'test_mode', attempts = attempts + 1
    WHERE id = p_id AND status = 'failed' RETURNING patient_code INTO v_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not failed' USING ERRCODE = 'RP440';
  END IF;
  PERFORM public.rpm_write_audit('Retried a failed message (test mode, not sent)', v_code);
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.check_heartbeat(timestamptz) FROM public, anon, authenticated;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_platform_status(), public.rpm_failed_messages(),
  public.rpm_retry_message(uuid) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_platform_status(), public.rpm_failed_messages(),
  public.rpm_retry_message(uuid) TO authenticated;
--> statement-breakpoint
SELECT cron.schedule('rpm-heartbeat-watch', '* * * * *', 'SELECT private.check_heartbeat()');
--> statement-breakpoint
-- pg_cron keeps a row for every run: the nightly tidy now clears this job's too.
SELECT cron.schedule('rpm-engine-tidy', '17 2 * * *', $$
  DELETE FROM cron.job_run_details WHERE end_time < now() - interval '1 day'
    AND jobid IN (SELECT jobid FROM cron.job WHERE jobname IN ('rpm-engine-tick', 'rpm-heartbeat-watch'))
$$);
