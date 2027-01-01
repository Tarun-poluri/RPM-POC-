/** Reads today's values out of ROOK's on-demand replies. Shown to the patient only; nothing is stored or judged. */
import type { WatchReading, WatchToday } from "@/types/patient-type";

type Json = Record<string, unknown>;

const at = (value: unknown, ...path: string[]) =>
  path.reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Json)[key] : undefined), value);

/** The newest event that carries the value. ROOK sends null or 0 for what wasn't measured. */
function latest(reply: unknown, kind: string, group: string, field: string): WatchReading | null {
  const events = at(reply, "body_health", "events", kind);
  let found: WatchReading | null = null;
  for (const event of Array.isArray(events) ? events : []) {
    const value = at(event, group, field);
    const time = at(event, "metadata", "datetime_string");
    if (typeof value !== "number" || value <= 0 || typeof time !== "string") {
      continue;
    }
    if (!found || Date.parse(time) > Date.parse(found.at)) {
      found = { value: Math.round(value), at: time };
    }
  }
  return found;
}

const total = (value: unknown) => (typeof value === "number" && value > 0 ? Math.round(value) : null);

export function readToday(replies: { heartRate: unknown; oxygen: unknown; physical: unknown; sleep: unknown }): WatchToday {
  const steps = at(replies.physical, "physical_health", "summary", "physical_summary", "distance", "steps_int");
  const seconds = at(
    replies.sleep,
    "sleep_health",
    "summary",
    "sleep_summary",
    "duration",
    "sleep_duration_seconds_int",
  );
  return {
    heartRate: latest(replies.heartRate, "heart_rate_event", "heart_rate", "hr_avg_bpm_int"),
    spo2: latest(replies.oxygen, "oxygenation_event", "oxygenation", "saturation_avg_percentage_int"),
    steps: total(steps),
    sleepMinutes: total(typeof seconds === "number" ? seconds / 60 : null),
  };
}
