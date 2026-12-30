import "server-only";
import { careData, formatWhen } from "@/server/care/context";
import { requirePlatformAdmin } from "@/server/staff/context";
import type { ScenarioData, ScenarioResult } from "@/types/system-type";

type RunRow = {
  finished_at: string;
  rule_version: string;
  threshold_version: number;
  complete: boolean;
  passed: number;
  failed: number;
  rpm_scenario_results: ScenarioResult[];
};

/** The newest stored run and its results, failures first (BR-96, FEAT-15 9). Simulated patients only. */
export async function getScenarioRun(): Promise<ScenarioData> {
  const { supabase } = await requirePlatformAdmin();
  const result = await supabase
    .from("rpm_scenario_runs")
    .select(
      "finished_at, rule_version, threshold_version, complete, passed, failed, rpm_scenario_results(scenario, name, expected, requirements, passed, failure)",
    )
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const row = careData(result) as unknown as RunRow | null;
  if (!row) {
    return { run: null };
  }
  return {
    run: {
      finishedAt: formatWhen(row.finished_at),
      ruleVersion: row.rule_version,
      thresholdVersion: row.threshold_version,
      complete: row.complete,
      passed: row.passed,
      failed: row.failed,
      results: [...row.rpm_scenario_results].sort(
        (a, b) => Number(a.passed) - Number(b.passed) || a.name.localeCompare(b.name),
      ),
    },
  };
}
