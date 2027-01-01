import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "@/server/errors/app-error";
import { createAdminClient } from "@/server/supabase-admin";
import { documentTime, readDocument, type WatchEventInput } from "@/server/watch/rook-document";
import { ROOK_CLOCK_SKEW_MS, ROOK_MAX_BODY, WATCH_VALUES } from "@/utils/constant";

/**
 * The one adapter for watch data (BR-01). It takes two kinds of message: ROOK's documents (header
 * `X-ROOK-HASH`, see `receiveRookDocument`) and the simulator's events, whose header holds the hex
 * HMAC-SHA256 of the body keyed with `ROOK_WEBHOOK_SECRET`.
 *
 * { "event_id", "type": "daily_summary" | "connection_revoked", "user_id": patient code,
 *   "recorded_at": ISO time with zone, "data_source": "garmin", "data": { resting_hr, ... } }
 */
export type WatchEventResult = "stored" | "revoked" | "duplicate" | "ignored";

const TYPES = ["daily_summary", "connection_revoked"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** With no secret set, nothing is genuine. */
function isGenuine(body: string, signature: string | null) {
  const secret = process.env.ROOK_WEBHOOK_SECRET;
  if (!secret || !signature) {
    return false;
  }
  return matches(createHmac("sha256", secret).update(body).digest("hex"), signature);
}

function matches(expected: string, given: string) {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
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

async function store(event: WatchEventInput) {
  const { data, error } = await createAdminClient().rpc("rpm_ingest_watch_event", event);
  if (error) {
    // The code only: the message can quote the payload.
    throw new Error(`Watch event not stored (${error.code}).`);
  }
  return data as WatchEventResult;
}

/** The database function knows patients by code; ROOK knows them by record id. */
async function patientCode(userId: string) {
  if (!UUID.test(userId)) {
    return userId;
  }
  const { data, error } = await createAdminClient().from("rpm_patients").select("code").eq("id", userId).maybeSingle();
  if (error) {
    throw new Error(`Watch event not stored (${error.code}).`);
  }
  return (data?.code as string | undefined) ?? userId;
}

/**
 * ROOK signs the client id, user id and time, not the whole body. So the address must be HTTPS, and the
 * client id must be ours.
 */
export async function receiveRookDocument(body: string, hash: string): Promise<WatchEventResult> {
  const key = process.env.ROOK_SIGNING_KEY;
  if (!key || body.length > ROOK_MAX_BODY) {
    throw new AppError(401, "Signature check failed.");
  }
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw invalid();
  }
  const document = asObject(json);
  const part = (value: unknown) => (typeof value === "string" ? value : "");
  const time = part(document.action_datetime) || documentTime(document);
  const message = `${part(document.client_uuid)}${part(document.user_id)}${time}`;
  const ours = process.env.ROOK_CLIENT_UUID;
  if (!matches(createHmac("sha256", key).update(message).digest("hex"), hash.toLowerCase())) {
    throw new AppError(401, "Signature check failed.");
  }
  if (ours && document.client_uuid !== ours) {
    throw new AppError(401, "Signature check failed.");
  }
  const event = readDocument(document, WATCH_VALUES);
  if (!event) {
    return "ignored";
  }
  if (!isText(event.p_user, 100) || !isText(event.p_event_id, 200) || !ISO_TIME.test(event.p_recorded_at)) {
    throw invalid();
  }
  return store({ ...event, p_user: await patientCode(event.p_user) });
}

/** Checks the signature, then stores the event once through one database function. */
export async function receiveWatchEvent(body: string, signature: string | null): Promise<WatchEventResult> {
  if (body.length > ROOK_MAX_BODY || !isGenuine(body, signature)) {
    throw new AppError(401, "Signature check failed.");
  }
  return store(parseEvent(body) as WatchEventInput);
}
