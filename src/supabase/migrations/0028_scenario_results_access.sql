-- Scenario results (BR-96). Only the test reporter, on a direct connection, writes them; the platform admin
-- reads them through the policies in 0027. They hold no patient data.
REVOKE ALL ON public.rpm_scenario_runs, public.rpm_scenario_results FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.rpm_scenario_runs, public.rpm_scenario_results TO authenticated;
