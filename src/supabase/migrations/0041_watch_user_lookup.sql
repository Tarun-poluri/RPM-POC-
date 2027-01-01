-- ROOK names a patient by record id; the webhook turns that into the patient code. Two columns only.
GRANT SELECT (id, code) ON public.rpm_patients TO service_role;
