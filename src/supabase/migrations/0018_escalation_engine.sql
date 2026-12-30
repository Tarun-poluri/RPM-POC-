-- Escalation and notifications (BR-31-41, 43, 45). Staff only read these tables; every write is made by
-- the functions below, which run inside the database.
REVOKE ALL ON public.rpm_notifications, public.rpm_on_call_shifts, public.rpm_public_holidays
  FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_notifications, public.rpm_on_call_shifts, public.rpm_public_holidays TO authenticated;
--> statement-breakpoint
-- One record of each escalation step an alert has taken, so no step is sent twice.
CREATE UNIQUE INDEX rpm_alert_events_one_per_step ON public.rpm_alert_events (alert_id, (details ->> 'step'))
  WHERE kind = 'notified';
--> statement-breakpoint
UPDATE public.rpm_alerts SET urgent_at = updated_at WHERE level = 'urgent';
--> statement-breakpoint
-- Monday to Friday, other than a public holiday (BR-34).
CREATE FUNCTION private.is_working_day(p_day date) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT extract(isodow FROM p_day) < 6 AND NOT EXISTS (SELECT 1 FROM public.rpm_public_holidays WHERE day = p_day)
$$;
--> statement-breakpoint
-- 9 am to 6 pm in India, on a working day.
CREATE FUNCTION private.is_working_time(p_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT private.is_working_day((p_at AT TIME ZONE 'Asia/Kolkata')::date)
    AND (p_at AT TIME ZONE 'Asia/Kolkata')::time >= time '09:00'
    AND (p_at AT TIME ZONE 'Asia/Kolkata')::time < time '18:00'
$$;
--> statement-breakpoint
-- The first time it is `p_time` in India on a working day, at or after `p_from`.
CREATE FUNCTION private.first_working_at(p_from timestamptz, p_time time) RETURNS timestamptz
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_day date := (p_from AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  WHILE NOT private.is_working_day(v_day) OR (v_day + p_time) AT TIME ZONE 'Asia/Kolkata' < p_from LOOP
    v_day := v_day + 1;
  END LOOP;
  RETURN (v_day + p_time) AT TIME ZONE 'Asia/Kolkata';
END $$;
--> statement-breakpoint
-- The one adapter for messages to staff. No provider is connected, so a message is recorded as test mode
-- and never sent. It carries the patient code only (BR-37); SMS and email add a link that needs sign-in (BR-40).
CREATE FUNCTION private.send_message(
  p_alert uuid, p_patient uuid, p_code text, p_staff uuid, p_channel text, p_kind text, p_body text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_link text := '';
BEGIN
  IF p_channel IN ('sms', 'email') THEN
    SELECT CASE role WHEN 'doctor' THEN ' Open: /doctor/patients/' ELSE ' Open: /nurse/patients/' END || p_patient
      INTO v_link FROM public.rpm_staff WHERE id = p_staff;
  END IF;
  INSERT INTO public.rpm_outbox
    (patient_id, patient_code, channel, kind, body, status, alert_id, recipient_staff_id)
  VALUES (p_patient, p_code, p_channel, p_kind, p_body || v_link, 'test_mode', p_alert, p_staff);
END $$;
--> statement-breakpoint
-- A staff WhatsApp message that fails is sent again by SMS (BR-39).
CREATE FUNCTION private.sms_fallback() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.rpm_outbox WHERE alert_id = NEW.alert_id
      AND recipient_staff_id = NEW.recipient_staff_id AND kind = NEW.kind AND channel = 'sms') THEN
    PERFORM private.send_message(NEW.alert_id, NEW.patient_id, NEW.patient_code, NEW.recipient_staff_id,
      'sms', NEW.kind, NEW.body);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_outbox_sms_fallback AFTER UPDATE OF status ON public.rpm_outbox
  FOR EACH ROW WHEN (NEW.status = 'failed' AND OLD.status <> 'failed' AND NEW.channel = 'whatsapp'
    AND NEW.recipient_staff_id IS NOT NULL)
  EXECUTE FUNCTION private.sms_fallback();
--> statement-breakpoint
-- One step of an alert's escalation: an in-app notice and the messages for each person it concerns. A step
-- that finds nobody is left undone, so it is tried again.
CREATE FUNCTION private.notify_step(p_alert public.rpm_alerts, p_step text, p_now timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_patient record;
  v_staff uuid;
  v_channel text;
  v_channels text[] := CASE p_alert.level WHEN 'urgent' THEN ARRAY['whatsapp', 'sms', 'email']
    ELSE ARRAY['whatsapp'] END;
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
END $$;
--> statement-breakpoint
-- Takes every step that is due. Only an open alert escalates: acknowledging or resolving one stops it
-- (BR-45). The row lock makes an acknowledgement and a step wait for each other. Escalation runs on real
-- time (BR-97); `p_now` is there for the tests.
CREATE FUNCTION private.escalate(p_alert uuid, p_now timestamptz DEFAULT now()) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_alert public.rpm_alerts;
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
    IF p_now >= v_alert.urgent_at + make_interval(mins => CASE WHEN v_demo THEN 1 ELSE 10 END) THEN
      PERFORM private.notify_step(v_alert, 'urgent_doctor', p_now);
    END IF;
    IF p_now >= v_alert.urgent_at + make_interval(mins => CASE WHEN v_demo THEN 3 ELSE 30 END) THEN
      PERFORM private.notify_step(v_alert, 'urgent_on_call', p_now);
    END IF;
    RETURN;
  END IF;

  -- Review: nobody is disturbed outside working hours (BR-35).
  IF NOT private.is_working_time(p_now) THEN
    RETURN;
  END IF;
  IF private.is_working_time(v_alert.opened_at) OR p_now >= private.first_working_at(v_alert.opened_at, '09:00') THEN
    PERFORM private.notify_step(v_alert, 'review_nurse', p_now);
  END IF;
  -- Still unacknowledged at 11 am: the next one after it opened (BR-36, OQ-14).
  IF p_now >= private.first_working_at(v_alert.opened_at, '11:00') THEN
    PERFORM private.notify_step(v_alert, 'review_doctor', p_now);
  END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION private.mark_urgent_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.level = 'urgent' AND (TG_OP = 'INSERT' OR OLD.level <> 'urgent') THEN
    NEW.urgent_at := now();
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_alerts_urgent_at BEFORE INSERT OR UPDATE OF level ON public.rpm_alerts
  FOR EACH ROW EXECUTE FUNCTION private.mark_urgent_at();
--> statement-breakpoint
-- The first step goes the moment an alert opens or becomes Urgent; the engine tick takes the later ones.
CREATE FUNCTION private.escalate_alert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM private.escalate(NEW.id);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_alerts_escalate AFTER INSERT OR UPDATE OF level ON public.rpm_alerts
  FOR EACH ROW EXECUTE FUNCTION private.escalate_alert();
--> statement-breakpoint
-- The check-in rules (BR-07, 08, 09, 19). An urgent answer raises an open Review alert to Urgent instead of
-- opening a second one; with none open, it opens an Urgent alert.
CREATE OR REPLACE FUNCTION private.evaluate_checkin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_thresholds public.rpm_threshold_versions := private.active_thresholds();
  v_reason text;
  v_has_review boolean;
  v_details jsonb := jsonb_build_object(
    'breathing', NEW.breathing, 'phlegmChanged', NEW.phlegm_changed, 'inhalerMore', NEW.inhaler_more,
    'fever', NEW.fever, 'spo2', NEW.spo2, 'byFamily', NEW.by_family,
    'limit', (v_thresholds.rules ->> 'criticalSpo2')::integer);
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
      PERFORM private.open_alert(NEW.patient_id, v_reason, 'urgent', v_thresholds.version, 'clinic',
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
  INSERT INTO public.rpm_heartbeats DEFAULT VALUES;
  DELETE FROM public.rpm_heartbeats WHERE ticked_at < now() - interval '7 days';
END $$;
--> statement-breakpoint
-- Marks the caller's own notices as read. Reading one is not acknowledging the alert.
CREATE FUNCTION public.rpm_read_notifications(p_ids uuid[]) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.rpm_notifications SET read_at = now()
  WHERE id = ANY(p_ids) AND staff_id = private.staff_id() AND read_at IS NULL
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.is_working_day(date), private.is_working_time(timestamptz),
  private.first_working_at(timestamptz, time), private.send_message(uuid, uuid, text, uuid, text, text, text),
  private.sms_fallback(), private.notify_step(public.rpm_alerts, text, timestamptz),
  private.escalate(uuid, timestamptz), private.mark_urgent_at(), private.escalate_alert()
  FROM public, anon, authenticated;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_read_notifications(uuid[]) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_read_notifications(uuid[]) TO authenticated;
