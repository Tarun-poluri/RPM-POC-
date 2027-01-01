import { and, asc, eq, isNotNull } from "drizzle-orm";
import { client, db } from "./index";
import { inboundEvents, patients } from "./schema";

/**
 * `npm run watch:report -- P-0036` lists which data types a patient's watch has sent, by source: the
 * evidence for the Indian-brand test. It prints counts of values, never the values.
 */
const FIELDS: Record<string, string> = {
  steps_int: "steps",
  sleep_duration_seconds_int: "sleep",
  hr_resting_bpm_int: "resting heart rate",
  hr_avg_bpm_int: "average heart rate",
  saturation_avg_percentage_int: "SpO2",
  breaths_avg_per_min_int: "breathing rate",
};

function collect(node: unknown, found: Set<string>) {
  if (!node || typeof node !== "object") {
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (FIELDS[key] && typeof value === "number" && value > 0) {
      found.add(FIELDS[key]);
    }
    collect(value, found);
  }
}

async function main() {
  const code = process.argv[2];
  if (!code) {
    throw new Error("Give a patient code: npm run watch:report -- P-0036");
  }
  const rows = await db
    .select({ payload: inboundEvents.payload })
    .from(inboundEvents)
    .innerJoin(patients, eq(patients.id, inboundEvents.patientId))
    .where(and(eq(patients.code, code), isNotNull(inboundEvents.payload)))
    .orderBy(asc(inboundEvents.recordedAt));

  const bySource = new Map<string, { messages: number; days: Map<string, number> }>();
  for (const { payload } of rows) {
    const source = JSON.stringify(payload).match(/"sources_of_data_array":\["([^"]+)"/)?.[1];
    // The simulator's events carry no source list.
    if (!source) {
      continue;
    }
    const entry = bySource.get(source) ?? { messages: 0, days: new Map<string, number>() };
    const found = new Set<string>();
    collect(payload, found);
    entry.messages += 1;
    found.forEach((field) => entry.days.set(field, (entry.days.get(field) ?? 0) + 1));
    bySource.set(source, entry);
  }

  if (!bySource.size) {
    console.log(`No ROOK data stored for ${code} yet.`);
  }
  for (const [source, { messages, days }] of bySource) {
    console.log(`${source}: ${messages} messages`);
    for (const field of new Set(Object.values(FIELDS))) {
      console.log(`  ${field}: ${days.has(field) ? `in ${days.get(field)} messages` : "never sent"}`);
    }
  }
}

main()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => client.end());
