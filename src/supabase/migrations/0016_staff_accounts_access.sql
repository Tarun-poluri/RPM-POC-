-- Staff accounts are written by the server with the service key, which had no rights on these
-- tables. It gets only what creating and deactivating needs: no delete, and only the status can change.
GRANT SELECT, INSERT ON public.rpm_staff TO service_role;
--> statement-breakpoint
GRANT UPDATE (status) ON public.rpm_staff TO service_role;
--> statement-breakpoint
-- Admin sign-up has no session to write its audit record through.
GRANT INSERT ON public.rpm_audit_log TO service_role;
