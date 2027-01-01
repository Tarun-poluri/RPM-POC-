/** Turns one ROOK webhook document into the event our database function takes. */
export interface WatchEventInput {
  p_event_id: string;
  p_type: "daily_summary" | "connection_revoked";
  p_user: string;
  p_source: string | null;
  p_recorded_at: string;
  p_values: Record<string, number>;
  p_payload: unknown;
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => !!value && typeof value === "object" && !Array.isArray(value);

const at = (value: unknown, ...path: string[]) =>
  path.reduce<unknown>((node, key) => (isObject(node) ? node[key] : undefined), value);

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The first `metadata.datetime_string` anywhere in the document: ROOK signs it. */
export function documentTime(value: unknown): string {
  if (!value || typeof value !== "object") {
    return "";
  }
  const own = text(at(value, "metadata", "datetime_string"));
  if (own) {
    return own;
  }
  for (const child of Object.values(value)) {
    const found = documentTime(child);
    if (found) {
      return found;
    }
  }
  return "";
}

/** Second-by-second arrays are large and unused, so they are not kept. */
function slim(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(slim);
  }
  if (!isObject(value)) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !key.endsWith("_granular_data_array") && key !== "non_structured_data_array")
      .map(([key, child]) => [key, slim(child)]),
  );
}

/**
 * The numbers we keep. ROOK sends 0 or null for what a watch didn't measure, so anything outside what a
 * watch can report is left out rather than refused.
 */
function pick(given: Record<string, unknown>, bounds: Record<string, { min: number; max: number }>) {
  const values: Record<string, number> = {};
  for (const [name, value] of Object.entries(given)) {
    if (typeof value !== "number" || !Number.isFinite(value) || (value === 0 && name !== "steps")) {
      continue;
    }
    const rounded = Math.round(value);
    if (rounded >= bounds[name].min && rounded <= bounds[name].max) {
      values[name] = rounded;
    }
  }
  return values;
}

/** Null for a document we don't use. */
export function readDocument(
  document: Json,
  bounds: Record<string, { min: number; max: number }>,
): WatchEventInput | null {
  if (document.action === "user_disconnected") {
    const time = text(document.action_datetime);
    return {
      p_event_id: `disconnected:${text(document.user_id)}:${time}`,
      p_type: "connection_revoked",
      p_user: text(document.user_id),
      p_source: null,
      p_recorded_at: time,
      p_values: {},
      p_payload: document,
    };
  }

  const kind = text(document.data_structure);
  let summary: unknown;
  let values: Record<string, unknown>;
  if (kind === "sleep_summary") {
    summary = at(document, "sleep_health", "summary", "sleep_summary");
    const seconds = at(summary, "duration", "sleep_duration_seconds_int");
    values = {
      sleep_minutes: typeof seconds === "number" ? seconds / 60 : null,
      resting_hr: at(summary, "heart_rate", "hr_resting_bpm_int"),
      spo2_overnight: at(summary, "breathing", "saturation_avg_percentage_int"),
      breathing_rate: at(summary, "breathing", "breaths_avg_per_min_int"),
    };
  } else if (kind === "physical_summary") {
    summary = at(document, "physical_health", "summary", "physical_summary");
    values = { steps: at(summary, "distance", "steps_int") };
  } else {
    return null;
  }

  const time = text(at(summary, "metadata", "datetime_string"));
  const sources = at(summary, "metadata", "sources_of_data_array");
  return {
    p_event_id: `${kind}:${text(document.user_id)}:${time}:${Number(document.document_version) || 1}`,
    p_type: "daily_summary",
    p_user: text(document.user_id),
    p_source: Array.isArray(sources) ? text(sources[0]).toLowerCase() : "",
    p_recorded_at: time,
    p_values: pick(values, bounds),
    p_payload: slim(document),
  };
}
