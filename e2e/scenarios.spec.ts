import { expect, test } from "@playwright/test";
import { ALERT_RULES } from "../src/utils/constant";
import { anonClient, dataClient, savedStaff } from "./auth";
import { SCENARIOS } from "./scenario-library";

/** The scenario library of FEAT-15 5. Invented patients only; nothing is ever sent. */
test("BR-95: every alert rule has a scenario", () => {
  const covered = new Set(SCENARIOS.flatMap((scenario) => scenario.rules));
  expect(Object.keys(ALERT_RULES).filter((rule) => !covered.has(rule))).toEqual([]);
});

for (const { key, name, requirements, expected, run } of SCENARIOS) {
  test(`${requirements.join(", ")}: ${name}`, { annotation: { type: "scenario", description: key } }, async ({
    baseURL,
  }) => {
    expect(await run(baseURL!)).toEqual(expected);
  });
}

test("only a platform admin reads stored results, and no client writes them", async () => {
  const admin = dataClient(savedStaff("platform-admin").cookies);
  expect((await admin.from("rpm_scenario_runs").select("id")).error).toBeNull();
  for (const client of [dataClient(savedStaff("nurse").cookies), dataClient(savedStaff("clinic-admin").cookies)]) {
    expect((await client.from("rpm_scenario_runs").select("id")).data).toEqual([]);
    expect((await client.from("rpm_scenario_results").select("scenario")).data).toEqual([]);
  }
  expect((await anonClient().from("rpm_scenario_results").select("scenario")).error).not.toBeNull();
  const forged = { scenario: "x", name: "x", requirements: [], rules: [], expected: "x", passed: true };
  expect((await admin.from("rpm_scenario_results").insert(forged)).error).not.toBeNull();
});
