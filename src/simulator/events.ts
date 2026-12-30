import { createHmac } from "node:crypto";

/**
 * Messages in the shape the watch webhook takes (see `src/server/watch/rook-service.ts`). There is no ROOK
 * account and no captured payload yet, so the shape is ours; change it here when the adapter changes.
 */
export type WatchValues = Partial<
  Record<"resting_hr" | "spo2_overnight" | "breathing_rate" | "sleep_minutes" | "steps", number>
>;

/** YYYY-MM-DD in India, a number of days before today. */
export const dayBefore = (before: number) =>
  new Date(Date.now() - before * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** A time in India on a day before today. */
export const timeOn = (before: number, time = "00:00") => `${dayBefore(before)}T${time}:00+05:30`;

/** One day's values. The id follows from the patient and the day, so sending it again counts once (BR-02). */
export const dailySummary = (code: string, before: number, data: WatchValues) => ({
  event_id: `sim-${code}-${dayBefore(before)}`,
  type: "daily_summary" as const,
  user_id: code,
  data_source: "garmin",
  recorded_at: timeOn(before),
  data,
});

export const linkRevoked = (code: string, before: number) => ({
  event_id: `sim-${code}-revoked`,
  type: "connection_revoked" as const,
  user_id: code,
  recorded_at: timeOn(before, "12:00"),
});

export type WatchEvent = ReturnType<typeof dailySummary> | ReturnType<typeof linkRevoked>;

export const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("hex");
