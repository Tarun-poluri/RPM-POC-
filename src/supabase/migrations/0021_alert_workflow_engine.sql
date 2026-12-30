-- Acknowledge, hand over and resolve (BR-45, 48-53). Staff still only read the tables; every change is made
-- by the functions below, which check the care team, lock the alert and record who did it.

-- Staff messages about an alert now link to the alert page (BR-40).
CREATE OR REPLACE FUNCTION private.send_message(
  p_alert uuid, p_patient uuid, p_code text, p_staff uuid, p_channel text, p_kind text, p_body text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_link text := '';
BEGIN
  IF p_channel IN ('sms', 'email') THEN
    SELECT CASE role WHEN 'doctor' THEN ' Open: /doctor/alert/' ELSE ' Open: /nurse/alert/' END || p_alert
      INTO v_link FROM public.rpm_staff WHERE id = p_staff;
  END IF;
  INSERT INTO public.rpm_outbox
    (patient_id, patient_code, channel, kind, body, status, alert_id, recipient_staff_id)
  VALUES (p_patient, p_code, p_channel, p_kind, p_body || v_link, 'test_mode', p_alert, p_staff);
END $$;
--> statement-breakpoint
-- One person told something about one alert: an in-app notice, shown again if they had read an earlier one,
-- and a message on each channel given.
CREATE FUNCTION private.tell_staff(
  p_alert public.rpm_alerts, p_staff uuid, p_step text, p_channels text[], p_body text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_code text;
  v_channel text;
BEGIN
  SELECT code INTO v_code FROM public.rpm_patients WHERE id = p_alert.patient_id;
  INSERT INTO public.rpm_notifications (staff_id, patient_id, patient_code, alert_id, step)
  VALUES (p_staff, p_alert.patient_id, v_code, p_alert.id, p_step)
  ON CONFLICT (alert_id, staff_id, step) DO UPDATE SET created_at = now(), read_at = NULL;
  FOREACH v_channel IN ARRAY p_channels LOOP
    PERFORM private.send_message(p_alert.id, p_alert.patient_id, v_code, p_staff, v_channel, p_step,
      'RPM: ' || p_body || ' Patient code ' || v_code || '.');
  END LOOP;
END $$;
--> statement-breakpoint
-- A repeat check-in on an alert somebody already owns (BR-16, BR-45). It stays acknowledged with the same
-- owner and nobody further down the chain is told, but the owner must hear of it: of a repeat red flag, and
-- of an owned Review alert becoming Urgent. If the owner's account is no longer active, the care team hears.
CREATE FUNCTION private.tell_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
    PERFORM private.tell_staff(v_alert, v_staff, 'urgent_repeat', ARRAY['whatsapp', 'sms', 'email'],
      'New check-in on an Urgent alert you have.');
  END LOOP;
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  SELECT v_alert.id, v_alert.patient_id, 'owner_told', v_alert.level, jsonb_build_object('owner', full_name)
    FROM public.rpm_staff WHERE id = v_alert.owner_id AND status = 'active';
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_alert_events_tell_owner AFTER INSERT ON public.rpm_alert_events
  FOR EACH ROW WHEN (NEW.kind IN ('raised', 'updated')) EXECUTE FUNCTION private.tell_owner();
--> statement-breakpoint
-- An Urgent alert still not resolved 60 minutes after it was acknowledged: one reminder, to the owner and
-- nobody else (BR-53). `p_now` is there for the tests.
CREATE FUNCTION private.remind_owner(p_alert uuid, p_now timestamptz DEFAULT now()) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
  PERFORM private.tell_staff(v_alert, v_alert.owner_id, 'urgent_reminder', ARRAY['whatsapp', 'sms', 'email'],
    'An Urgent alert you acknowledged is not resolved.');
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  VALUES (p_alert, v_alert.patient_id, 'reminded', v_alert.level, jsonb_build_object('owner', v_name));
END $$;
--> statement-breakpoint
-- The alert, locked, if the caller is a nurse or doctor of the patient's care team. Any other alert does
-- not exist to them.
CREATE FUNCTION private.lock_team_alert(p_alert uuid) RETURNS public.rpm_alerts
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_alert public.rpm_alerts;
BEGIN
  SELECT a.* INTO v_alert FROM public.rpm_alerts a JOIN public.rpm_patients p ON p.id = a.patient_id
    WHERE a.id = p_alert AND p.care_team_id = private.clinical_team_id()
    FOR UPDATE OF a;
  IF v_alert.id IS NULL THEN
    RAISE EXCEPTION 'alert not found' USING ERRCODE = 'RP420';
  END IF;
  RETURN v_alert;
END $$;
--> statement-breakpoint
-- The first acknowledgement wins and makes the caller the owner (BR-48, BR-49). The row lock makes a second
-- one wait, and it then returns the owner's name instead. Null means the caller owns the alert.
CREATE FUNCTION public.rpm_acknowledge_alert(p_alert_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_alert public.rpm_alerts := private.lock_team_alert(p_alert_id);
  v_me uuid := private.staff_id();
BEGIN
  IF v_alert.status = 'resolved' THEN
    RAISE EXCEPTION 'already resolved' USING ERRCODE = 'RP421';
  END IF;
  IF v_alert.status = 'acknowledged' THEN
    RETURN (SELECT full_name FROM public.rpm_staff WHERE id = v_alert.owner_id AND id <> v_me);
  END IF;
  UPDATE public.rpm_alerts SET status = 'acknowledged', owner_id = v_me, acknowledged_at = now(),
    updated_at = now() WHERE id = p_alert_id;
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  SELECT p_alert_id, v_alert.patient_id, 'acknowledged', v_alert.level, jsonb_build_object('by', full_name)
    FROM public.rpm_staff WHERE id = v_me;
  PERFORM public.rpm_write_audit('Acknowledged alert', private.team_patient_code(v_alert.patient_id));
  RETURN NULL;
END $$;
--> statement-breakpoint
-- The owner gives the alert to another nurse or doctor of the care team (BR-50, BR-81). Anyone in the team
-- may do it once the owner's account is deactivated, so no alert is stranded.
CREATE FUNCTION public.rpm_hand_over_alert(p_alert_id uuid, p_staff_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_alert public.rpm_alerts := private.lock_team_alert(p_alert_id);
  v_me uuid := private.staff_id();
  v_to text;
BEGIN
  IF v_alert.status = 'resolved' THEN
    RAISE EXCEPTION 'already resolved' USING ERRCODE = 'RP421';
  END IF;
  IF v_alert.status = 'open' THEN
    RAISE EXCEPTION 'not acknowledged' USING ERRCODE = 'RP423';
  END IF;
  IF v_alert.owner_id <> v_me
    AND EXISTS (SELECT 1 FROM public.rpm_staff WHERE id = v_alert.owner_id AND status = 'active') THEN
    RAISE EXCEPTION 'not the owner' USING ERRCODE = 'RP422';
  END IF;
  SELECT full_name INTO v_to FROM public.rpm_staff
    WHERE id = p_staff_id AND id <> v_alert.owner_id AND status = 'active' AND role IN ('nurse', 'doctor')
      AND care_team_id = private.clinical_team_id();
  IF v_to IS NULL THEN
    RAISE EXCEPTION 'not in the care team' USING ERRCODE = 'RP424';
  END IF;
  UPDATE public.rpm_alerts SET owner_id = p_staff_id, updated_at = now() WHERE id = p_alert_id;
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  SELECT p_alert_id, v_alert.patient_id, 'handed_over', v_alert.level,
      jsonb_build_object('by', full_name, 'to', v_to)
    FROM public.rpm_staff WHERE id = v_me;
  IF p_staff_id <> v_me THEN
    PERFORM private.tell_staff(v_alert, p_staff_id, 'handover', ARRAY[]::text[], '');
  END IF;
  -- Staff are named by id in the audit log, never by name.
  PERFORM public.rpm_write_audit('Handed over alert to staff ' || p_staff_id,
    private.team_patient_code(v_alert.patient_id));
END $$;
--> statement-breakpoint
-- Only the owner resolves, with one outcome and an optional note (BR-51, BR-52).
CREATE FUNCTION public.rpm_resolve_alert(p_alert_id uuid, p_outcome text, p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_alert public.rpm_alerts;
  v_me uuid := private.staff_id();
BEGIN
  -- The patient first, then the alert: the order the rules take their locks in.
  PERFORM private.lock_patient(a.patient_id) FROM public.rpm_alerts a JOIN public.rpm_patients p
    ON p.id = a.patient_id WHERE a.id = p_alert_id AND p.care_team_id = private.clinical_team_id();
  v_alert := private.lock_team_alert(p_alert_id);
  IF v_alert.status = 'resolved' THEN
    RAISE EXCEPTION 'already resolved' USING ERRCODE = 'RP421';
  END IF;
  IF v_alert.status = 'open' THEN
    RAISE EXCEPTION 'not acknowledged' USING ERRCODE = 'RP423';
  END IF;
  IF v_alert.owner_id IS DISTINCT FROM v_me THEN
    RAISE EXCEPTION 'not the owner' USING ERRCODE = 'RP422';
  END IF;
  IF p_outcome IS NULL OR length(coalesce(p_note, '')) > 500 THEN
    RAISE EXCEPTION 'invalid outcome or note' USING ERRCODE = '22023';
  END IF;
  UPDATE public.rpm_alerts SET status = 'resolved', outcome = p_outcome, resolve_note = nullif(btrim(p_note), ''),
    resolved_at = now(), updated_at = now() WHERE id = p_alert_id;
  INSERT INTO public.rpm_alert_events (alert_id, patient_id, kind, level, details)
  SELECT p_alert_id, v_alert.patient_id, 'resolved', v_alert.level,
      jsonb_build_object('by', full_name, 'outcome', p_outcome)
    FROM public.rpm_staff WHERE id = v_me;
  -- The note is patient information, so it stays out of the audit log.
  PERFORM public.rpm_write_audit('Resolved alert', private.team_patient_code(v_alert.patient_id));
  -- The baseline was held while the alert was open (BR-28).
  PERFORM private.refresh_baselines(v_alert.patient_id);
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
    WHERE status = 'acknowledged' AND level = 'urgent' AND acknowledged_at <= now() - interval '60 minutes'
    ORDER BY id LOOP
    PERFORM private.remind_owner(v_alert);
  END LOOP;
  INSERT INTO public.rpm_heartbeats DEFAULT VALUES;
  DELETE FROM public.rpm_heartbeats WHERE ticked_at < now() - interval '7 days';
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.tell_staff(public.rpm_alerts, uuid, text, text[], text), private.tell_owner(),
  private.remind_owner(uuid, timestamptz), private.lock_team_alert(uuid) FROM public, anon, authenticated;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_acknowledge_alert(uuid), public.rpm_hand_over_alert(uuid, uuid),
  public.rpm_resolve_alert(uuid, text, text) FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_acknowledge_alert(uuid), public.rpm_hand_over_alert(uuid, uuid),
  public.rpm_resolve_alert(uuid, text, text) TO authenticated;
