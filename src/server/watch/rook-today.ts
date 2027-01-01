/** Reads today's values out of ROOK's on-demand replies. Shown to the patient only; nothing is stored or judged. */
import type { WatchReading, WatchToday } from "@/types/patient-type";

type Json = Record<string, unknown>;

const at = (value: unknown, ...path: string[]) =>
  path.reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Json)[key] : undefined), value);

/**
 * The newest single measurement. ROOK groups an event by the hour: its samples hold the real times, and its
 * average is used only when there are none. Null or 0 means not measured.
 */
function latest(reply: unknown, kind: string, group: string, average: string, samples: string, sample: string) {
  const events = at(reply, "body_health", "events", kind);
  let found: WatchReading | null = null;
  const keep = (value: unknown, time: unknown) => {
    if (typeof value !== "number" || value <= 0 || typeof time !== "string") {
      return;
    }
    if (!found || Date.parse(time) > Date.parse(found.at)) {
      found = { value: Math.round(value), at: time };
    }
  };
  for (const event of Array.isArray(events) ? events : []) {
    const points = at(event, group, samples);
    if (Array.isArray(points) && points.length) {
      points.forEach((point) => keep(at(point, sample), at(point, "datetime_string")));
    } else {
      keep(at(event, group, average), at(event, "metadata", "datetime_string"));
    }
  }
  return found as WatchReading | null;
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
    heartRate: latest(
      replies.heartRate,
      "heart_rate_event",
      "heart_rate",
      "hr_avg_bpm_int",
      "hr_granular_data_array",
      "hr_bpm_int",
    ),
    spo2: latest(
      replies.oxygen,
      "oxygenation_event",
      "oxygenation",
      "saturation_avg_percentage_int",
      "saturation_granular_data_array",
      "saturation_percentage_int",
    ),
    steps: total(steps),
    sleepMinutes: total(typeof seconds === "number" ? seconds / 60 : null),
  };
}
