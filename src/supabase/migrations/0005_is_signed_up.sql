-- Lets sign-up say "you already have an account" before a code is sent. It answers only yes or no.
-- Signed-out callers need it, so anyone can ask whether a number has signed up (see the guide).
CREATE FUNCTION public.rpm_is_signed_up(p_phone text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.rpm_patients
    WHERE phone = ltrim(p_phone, '+') AND auth_user_id IS NOT NULL
  );
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.rpm_is_signed_up(text) FROM public;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.rpm_is_signed_up(text) TO anon, authenticated;
