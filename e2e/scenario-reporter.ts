import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import journal from "../src/supabase/migrations/meta/_journal.json";
import { withDatabase } from "./auth";
import { SCENARIOS } from "./scenario-library";

/** The first line of a failure, without colour codes. Every scenario patient is invented. */
const firstLine = (message = "") => message.replace(/\u001b\[[0-9;]*m/g, "").split("\n")[0].slice(0, 200);

/** Stores each run of the scenarios with the rule and threshold versions it used (BR-96, FEAT-15 8, 9). */
export default class ScenarioReporter implements Reporter {
  private startedAt = new Date();
  private results = new Map<string, TestResult>();

  onTestEnd(test: TestCase, result: TestResult) {
    const key = test.annotations.find((item) => item.type === "scenario")?.description;
    if (key && result.status !== "skipped") {
      this.results.set(key, result);
    }
  }

  async onEnd() {
    if (!this.results.size) {
      return;
    }
    const rows = SCENARIOS.filter((scenario) => this.results.has(scenario.key)).map((scenario) => {
      const result = this.results.get(scenario.key)!;
      const passed = result.status === "passed";
      return {
        scenario: scenario.key,
        name: scenario.name,
        requirements: scenario.requirements,
        rules: scenario.rules,
        expected: scenario.summary,
        passed,
        failure: passed ? null : firstLine(result.error?.message) || result.status,
      };
    });
    const passed = rows.filter((row) => row.passed).length;
    try {
      await withDatabase((sql) =>
        sql.begin(async (transaction) => {
          const [{ count }] = await transaction`SELECT count(*)::int AS count FROM drizzle.rpm_migrations`;
          const [run] = await transaction`INSERT INTO rpm_scenario_runs
              (started_at, finished_at, rule_version, threshold_version, complete, passed, failed)
            SELECT ${this.startedAt}, now(), ${journal.entries[count - 1]?.tag ?? `migration ${count}`},
              max(version), ${rows.length === SCENARIOS.length}, ${passed}, ${rows.length - passed}
            FROM rpm_threshold_versions RETURNING id`;
          await transaction`INSERT INTO rpm_scenario_results
            ${transaction(rows.map((row) => ({ run_id: run.id, ...row })))}`;
        }),
      );
      console.log(`Scenario results stored: ${passed} of ${rows.length} passed.`);
    } catch (error) {
      console.error("Scenario results could not be stored:", firstLine((error as Error).message));
      return { status: "failed" as const };
    }
  }
}
