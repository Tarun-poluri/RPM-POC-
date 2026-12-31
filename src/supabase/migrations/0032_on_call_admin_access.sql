-- The clinic admin keeps the rota and the holiday list with their own session. A row is added or
-- removed, never changed; the policies in 0031 say who may.
GRANT INSERT, DELETE ON public.rpm_on_call_shifts, public.rpm_public_holidays TO authenticated;
