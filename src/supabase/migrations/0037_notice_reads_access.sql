-- Read marks of notices: a user reads and adds their own, and nothing else. The marks go with the account.
REVOKE ALL ON public.rpm_notice_reads FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT ON public.rpm_notice_reads TO authenticated;
--> statement-breakpoint
ALTER TABLE public.rpm_notice_reads ADD CONSTRAINT rpm_notice_reads_user_id_auth_users_fk
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
