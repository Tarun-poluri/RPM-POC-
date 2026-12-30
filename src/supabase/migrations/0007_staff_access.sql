-- Staff access (BR-77, 78, 81, 83, 85, 86). Patient policies are left as they were.
ALTER TABLE public.rpm_staff ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.rpm_staff_security ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.rpm_staff_sessions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.rpm_audit_log ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.rpm_staff, public.rpm_staff_security, public.rpm_staff_sessions, public.rpm_audit_log
  FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_staff, public.rpm_audit_log TO authenticated;
--> statement-breakpoint
-- The audit log is append-only for everyone, the service key and scripts included.
REVOKE UPDATE, DELETE, TRUNCATE ON public.rpm_audit_log FROM service_role;
--> statement-breakpoint
CREATE FUNCTION private.refuse_audit_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'the audit log is append-only' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER rpm_audit_log_append_only BEFORE UPDATE OR DELETE ON public.rpm_audit_log
  FOR EACH ROW EXECUTE FUNCTION private.refuse_audit_change();
--> statement-breakpoint
CREATE TRIGGER rpm_audit_log_no_truncate BEFORE TRUNCATE ON public.rpm_audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION private.refuse_audit_change();
--> statement-breakpoint
-- The active staff member behind this token, whatever its sign-in level. The role in the token
-- must still match the staff record.
CREATE FUNCTION private.staff_account() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT id FROM public.rpm_staff
  WHERE auth_user_id = (SELECT auth.uid()) AND status = 'active'
    AND role::text = (SELECT auth.jwt()) -> 'app_metadata' ->> 'role';
$$;
--> statement-breakpoint
-- The same, only after the second step with this member's own authenticator. Supabase lets a
-- password alone add another authenticator, so "aal2" by itself proves nothing.
CREATE FUNCTION private.staff_verified() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT k.staff_id FROM public.rpm_staff_security k
    JOIN auth.sessions a ON a.id = ((SELECT auth.jwt()) ->> 'session_id')::uuid
      AND a.factor_id = k.totp_factor_id
  WHERE k.staff_id = private.staff_account() AND (SELECT auth.jwt()) ->> 'aal' = 'aal2';
$$;
--> statement-breakpoint
-- Who may read data: verified, and used within the last 30 minutes (BR-78).
CREATE FUNCTION private.staff_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT staff_id FROM public.rpm_staff_sessions
  WHERE session_id = ((SELECT auth.jwt()) ->> 'session_id')::uuid
    AND staff_id = private.staff_verified()
    AND last_seen_at > now() - interval '30 minutes';
$$;
--> statement-breakpoint
CREATE FUNCTION private.staff_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT role::text FROM public.rpm_staff WHERE id = private.staff_id() $$;
--> statement-breakpoint
-- The care team whose patients may be read: nurses and doctors only (BR-81, BR-83).
CREATE FUNCTION private.clinical_team_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT care_team_id FROM public.rpm_staff WHERE id = private.staff_id() AND role IN ('nurse', 'doctor') $$;
--> statement-breakpoint
CREATE FUNCTION private.team_patient_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT id FROM public.rpm_patients WHERE care_team_id = private.clinical_team_id() $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION private.staff_account(), private.staff_verified(), private.staff_id(),
  private.staff_role(), private.clinical_team_id(), private.team_patient_ids() FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.staff_account(), private.staff_verified(), private.staff_id(),
  private.staff_role(), private.clinical_team_id(), private.team_patient_ids() TO authenticated;
--> statement-breakpoint
-- The authenticator this member must use, or null before the first set-up.
CREATE FUNCTION public.rpm_my_factor() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS
$$ SELECT totp_factor_id FROM public.rpm_staff_security WHERE staff_id = private.staff_account() $$;
--> statement-breakpoint
-- Records a code before it is checked. False when the same code was used in the last 90 seconds,
-- which is how long one stays valid: Supabase itself accepts a code twice.
CREATE FUNCTION public.rpm_claim_code(p_code text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_staff uuid := private.staff_account();
BEGIN
  IF v_staff IS NULL THEN RETURN false; END IF;
  INSERT INTO public.rpm_staff_security AS k (staff_id, last_code, last_code_at)
  VALUES (v_staff, p_code, now())
  ON CONFLICT (staff_id) DO UPDATE SET last_code = p_code, last_code_at = now()
    WHERE k.last_code IS DISTINCT FROM p_code OR k.last_code_at < now() - interval '90 seconds';
  RETURN FOUND;
END $$;
--> statement-breakpoint
-- Called after a code is accepted. The first authenticator used becomes the only one; a later
-- change needs the record cleared by an administrator.
CREATE FUNCTION public.rpm_register_factor() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_staff uuid := private.staff_account();
  v_factor uuid;
BEGIN
  IF v_staff IS NULL OR (SELECT auth.jwt()) ->> 'aal' IS DISTINCT FROM 'aal2' THEN RETURN false; END IF;
  SELECT factor_id INTO v_factor FROM auth.sessions WHERE id = ((SELECT auth.jwt()) ->> 'session_id')::uuid;
  IF v_factor IS NULL THEN RETURN false; END IF;
  INSERT INTO public.rpm_staff_security AS k (staff_id, totp_factor_id) VALUES (v_staff, v_factor)
  ON CONFLICT (staff_id) DO UPDATE SET totp_factor_id = coalesce(k.totp_factor_id, v_factor);
  RETURN private.staff_verified() IS NOT NULL;
END $$;
--> statement-breakpoint
-- Called by the route guard. 'ok', 'idle' (over 30 minutes unused) or 'refused'. Only
-- `p_touch` counts as activity, so screens that refresh themselves don't keep a session alive.
CREATE FUNCTION public.rpm_staff_session(p_touch boolean) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_staff uuid := private.staff_verified();
  v_session uuid := ((SELECT auth.jwt()) ->> 'session_id')::uuid;
  v_seen timestamptz;
BEGIN
  IF v_staff IS NULL THEN RETURN 'refused'; END IF;
  SELECT last_seen_at INTO v_seen FROM public.rpm_staff_sessions WHERE session_id = v_session;
  IF v_seen IS NULL THEN
    INSERT INTO public.rpm_staff_sessions (session_id, staff_id) VALUES (v_session, v_staff)
    ON CONFLICT (session_id) DO NOTHING;
  ELSIF v_seen <= now() - interval '30 minutes' THEN
    RETURN 'idle';
  ELSIF p_touch THEN
    UPDATE public.rpm_staff_sessions SET last_seen_at = now() WHERE session_id = v_session;
  END IF;
  RETURN 'ok';
END $$;
--> statement-breakpoint
-- The only way to write the audit log: the writer is taken from the token, never from the caller.
CREATE FUNCTION public.rpm_write_audit(p_action text, p_patient_code text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF private.staff_id() IS NULL THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.rpm_audit_log (staff_id, staff_name, staff_role, action, patient_code)
  SELECT id, full_name, role, left(p_action, 200), left(p_patient_code, 20)
    FROM public.rpm_staff WHERE id = private.staff_id();
END $$;
--> statement-breakpoint
-- Admins learn which patients exist by code alone (BR-83).
CREATE FUNCTION public.rpm_admin_patient_codes() RETURNS TABLE (code text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF coalesce(private.staff_role(), '') NOT IN ('clinic_admin', 'platform_admin') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT p.code FROM public.rpm_patients p ORDER BY p.code;
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_my_factor(), public.rpm_claim_code(text), public.rpm_register_factor(),
  public.rpm_staff_session(boolean), public.rpm_write_audit(text, text), public.rpm_admin_patient_codes()
  FROM public, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_my_factor(), public.rpm_claim_code(text), public.rpm_register_factor(),
  public.rpm_staff_session(boolean), public.rpm_write_audit(text, text), public.rpm_admin_patient_codes()
  TO authenticated;
