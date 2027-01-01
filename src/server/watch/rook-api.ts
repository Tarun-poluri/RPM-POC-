import "server-only";
import { randomInt } from "node:crypto";
import { AppError } from "@/server/errors/app-error";
import { APP_NAME, PATIENT_PATH, ROOK_SANDBOX_URL } from "@/utils/constant";
import type { WatchConnection } from "@/types/patient-type";

/** Calls to ROOK. Without both credentials, connect and disconnect stay in test mode. */
export function isRookConfigured() {
  return !!(process.env.ROOK_CLIENT_UUID && process.env.ROOK_SECRET_KEY);
}

async function rookFetch<T>(path: string, body?: unknown): Promise<T> {
  const credentials = `${process.env.ROOK_CLIENT_UUID}:${process.env.ROOK_SECRET_KEY}`;
  const headers: Record<string, string> = {
    Authorization: `Basic ${Buffer.from(credentials).toString("base64")}`,
    // ROOK refuses a request without one.
    "User-Agent": "rpm-server",
  };
  if (body) {
    headers["Content-Type"] = "application/json";
  }
  try {
    const res = await fetch(new URL(path, process.env.ROOK_API_URL || ROOK_SANDBOX_URL), {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`ROOK answered ${res.status}`);
    }
    return (await res.json().catch(() => ({}))) as T;
  } catch (error) {
    // The message only: the address holds the patient code.
    console.error((error as Error).message);
    throw new AppError(502, "The watch service didn't answer. Please try again.");
  }
}

/** The link and QR code that tie the ROOK App on the patient's phone to their patient code. */
async function bindRookApp(userId: string) {
  // The patient's phone opens this, so it is the public address. The app calls itself on NEXT_PUBLIC_APP_URL.
  const appUrl = process.env.ROOK_PUBLIC_URL || (process.env.NEXT_PUBLIC_APP_URL ?? "");
  const notice = new URL(PATIENT_PATH.CONSENT_NOTICE, appUrl).toString();
  return rookFetch<{ qr_code?: string; universal_link?: string }>("/api/v1/extraction_app/binding/", {
    user_id: userId,
    metadata: { client_name: APP_NAME, tyc_url: notice, support_url: notice, complete_log_out: false },
    salt: String(randomInt(100_000, 1_000_000)),
  });
}

/** Garmin has its own sign-in, so it needs no phone app from us. Null once it is already approved. */
async function garminSignIn(userId: string) {
  const res = await rookFetch<{ authorized?: boolean; authorization_url?: string }>(
    `/api/v1/user_id/${encodeURIComponent(userId)}/data_source/Garmin/authorizer`,
  );
  return res.authorized ? null : (res.authorization_url ?? null);
}

export async function rookConnection(userId: string): Promise<WatchConnection> {
  const [app, garminUrl] = await Promise.all([
    bindRookApp(userId),
    // One way failing must not hide the other.
    garminSignIn(userId).catch(() => null),
  ]);
  return { appLink: app.universal_link ?? null, qrCode: app.qr_code ?? null, garminUrl };
}

export async function revokeRook(userId: string) {
  await rookFetch(`/api/v1/user_id/${encodeURIComponent(userId)}/data_sources/revoke_auth`, {});
}

/**
 * What ROOK has for a day, and the activity total of the day before. A kind it can't answer for is left
 * empty; all failing is an error.
 */
export async function rookDay(userId: string, date: string, dayBefore: string) {
  const get = (path: string, day: string) =>
    rookFetch<unknown>(`/v2/processed_data/${path}?user_id=${encodeURIComponent(userId)}&date=${day}`);
  const results = await Promise.allSettled([
    get("body_health/events/heart_rate", date),
    get("body_health/events/oxygenation", date),
    get("physical_health/summary", date),
    get("sleep_health/summary", date),
    get("physical_health/summary", dayBefore),
  ]);
  if (results.every((result) => result.status === "rejected")) {
    throw new AppError(502, "The watch service didn't answer. Please try again.");
  }
  const [heartRate, oxygen, physical, sleep, yesterday] = results.map((result) =>
    result.status === "fulfilled" ? result.value : null,
  );
  return { heartRate, oxygen, physical, sleep, yesterday };
}
