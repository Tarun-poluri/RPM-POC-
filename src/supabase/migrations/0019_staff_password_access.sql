-- MFA (BR-77) removed at the developer's request: an active staff member's password session now reads
-- staff data. Restore the check in 0007 before real patients or any public access.
-- Everything built on this function is unchanged: active status, the role in the token, the care team,
-- the 30-minute limit. The session must still exist, so a signed-out token reads nothing.
CREATE OR REPLACE FUNCTION private.staff_verified() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT private.staff_account() FROM auth.sessions
  WHERE id = ((SELECT auth.jwt()) ->> 'session_id')::uuid AND user_id = (SELECT auth.uid());
$$;
--> statement-breakpoint
COMMENT ON FUNCTION private.staff_verified() IS
  'The active member behind a live sign-in session. No second step: MFA removed, restore before real patients.';
