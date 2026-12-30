import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "@/server/errors/app-error";
import { createAdminClient } from "@/server/supabase-admin";
import { ROOK_CLOCK_SKEW_MS, ROOK_MAX_BODY, WATCH_VALUES } from "@/utils/constant";

/**
 * The one adapter for watch data (BR-01). There is no ROOK account, so the signature and the event shape are
 * ours: the header holds the hex HMAC-SHA256 of the body, keyed with `ROOK_WEBHOOK_SECRET`. Replace both with
 * ROOK's once there are real payloads.
 *
 * { "event_id", "type": "daily_summary" | "connection_revoked", "user_id": patient code,
 *   "recorded_at": ISO time with zone, "data_source": "garmin", "data": { resting_hr, ... } }
 */
export type WatchEventResult = "stored" | "revoked" | "duplicate" | "ignored";

const TYPES = ["daily_summary", "connection_revoked"];
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** With no secret set, nothing is genuine. */
function isGenuine(body: string, signature: string | null) {
  const secret = process.env.ROOK_WEBHOOK_SECRET;
  if (!secret || !signature) {
    return false;
  }
  const expected = Buffer.from(createHmac("sha256", secret).update(body).digest("hex"));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const invalid = () => new AppError(400, "That event can't be read.");

const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= max;

const asObject = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw invalid();
  }
  return value as Record<string, unknown>;
};

/** The values we keep, each a whole number within what a watch can report. */
function parseValues(data: unknown) {
  const given = asObject(data);
  const values: Record<string, number> = {};
  for (const [name, { min, max }] of Object.entries(WATCH_VALUES)) {
    const value = given[name];
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
      throw invalid();
    }
    values[name] = value;
  }
  return values;
}

function parseEvent(body: string) {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw invalid();
  }
  const event = asObject(json);
  const { event_id: eventId, type, user_id: user, recorded_at: recordedAt, data_source: source } = event;
  if (!isText(eventId, 200) || !isText(type, 40) || !TYPES.includes(type) || !isText(user, 100)) {
    throw invalid();
  }
  if (!isText(recordedAt, 40) || !ISO_TIME.test(recordedAt)) {
    throw invalid();
  }
  const time = Date.parse(recordedAt);
  if (Number.isNaN(time) || time > Date.now() + ROOK_CLOCK_SKEW_MS) {
    throw invalid();
  }
  const isSummary = type === "daily_summary";
  if (isSummary && !isText(source, 40)) {
    throw invalid();
  }
  return {
    p_event_id: eventId,
    p_type: type,
    p_user: user,
    p_source: isSummary ? (source as string).toLowerCase() : null,
    p_recorded_at: recordedAt,
    p_values: isSummary ? parseValues(event.data) : {},
    p_payload: event,
  };
}

/** Checks the signature, then stores the event once through one database function. */
export async function receiveWatchEvent(body: string, signature: string | null): Promise<WatchEventResult> {
  if (body.length > ROOK_MAX_BODY || !isGenuine(body, signature)) {
    throw new AppError(401, "Signature check failed.");
  }
  const { data, error } = await createAdminClient().rpc("rpm_ingest_watch_event", parseEvent(body));
  if (error) {
    // The code only: the message can quote the payload.
    throw new Error(`Watch event not stored (${error.code}).`);
  }
  return data as WatchEventResult;
}
