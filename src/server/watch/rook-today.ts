/** Reads today's values out of ROOK's on-demand replies. Shown to the patient only; nothing is stored or judged. */
import type { WatchActivity, WatchReading, WatchToday } from "@/types/patient-type";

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

const minutes = (seconds: unknown) => total(typeof seconds === "number" ? seconds / 60 : null);

/** The day's lowest and highest, taken over its hourly events. */
function range(reply: unknown) {
  const events = at(reply, "body_health", "events", "heart_rate_event");
  const values = (field: string) =>
    (Array.isArray(events) ? events : [])
      .map((event) => total(at(event, "heart_rate", field)))
      .filter((value): value is number => value !== null);
  const low = values("hr_minimum_bpm_int");
  const high = values("hr_maximum_bpm_int");
  return low.length && high.length ? { min: Math.min(...low), max: Math.max(...high) } : null;
}

function activity(reply: unknown): WatchActivity {
  const summary = at(reply, "physical_health", "summary", "physical_summary");
  const metres = total(at(summary, "distance", "traveled_distance_meters_float"));
  return {
    steps: total(at(summary, "distance", "steps_int")),
    distanceKm: metres === null ? null : Math.round(metres / 100) / 10,
    activeCalories: total(at(summary, "calories", "calories_net_active_kcal_float")),
  };
}

function sleep(reply: unknown): WatchToday["sleep"] {
  const duration = at(reply, "sleep_health", "summary", "sleep_summary", "duration");
  const asleep = minutes(at(duration, "sleep_duration_seconds_int"));
  if (asleep === null) {
    return null;
  }
  return {
    asleep,
    inBed: minutes(at(duration, "time_in_bed_seconds_int")),
    deep: minutes(at(duration, "deep_sleep_duration_seconds_int")),
    light: minutes(at(duration, "light_sleep_duration_seconds_int")),
    rem: minutes(at(duration, "rem_sleep_duration_seconds_int")),
  };
}

export function readToday(replies: {
  heartRate: unknown;
  oxygen: unknown;
  physical: unknown;
  sleep: unknown;
  yesterday: unknown;
}): WatchToday {
  return {
    heartRate: latest(
      replies.heartRate,
      "heart_rate_event",
      "heart_rate",
      "hr_avg_bpm_int",
      "hr_granular_data_array",
      "hr_bpm_int",
    ),
    heartRange: range(replies.heartRate),
    spo2: latest(
      replies.oxygen,
      "oxygenation_event",
      "oxygenation",
      "saturation_avg_percentage_int",
      "saturation_granular_data_array",
      "saturation_percentage_int",
    ),
    sleep: sleep(replies.sleep),
    today: activity(replies.physical),
    yesterday: activity(replies.yesterday),
  };
}
