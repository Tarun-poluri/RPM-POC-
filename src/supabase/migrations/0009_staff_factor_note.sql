-- Corrects the note on this function in 0007: Supabase does not let a password alone add an
-- authenticator once one is verified. The pin covers an authenticator added from a verified session.
COMMENT ON FUNCTION private.staff_verified() IS
  'The member behind a session verified with their own recorded authenticator. One added later from a verified session gives no access.';
