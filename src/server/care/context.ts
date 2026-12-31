import "server-only";
import { AppError } from "@/server/errors/app-error";
import { unwrap } from "@/server/patient/context";
import { daysAgo, dayKey, formatDate } from "@/server/patient/dates";
import { BASELINE } from "@/utils/constant";

export const NOT_FOUND = "Patient not found.";

/** The database's own refusals, as the replies staff see. */
const REFUSALS: Record<string, [number, string]> = {
  "42501": [403, "Your account can't do this."],
  RP400: [400, "Choose a doctor from your care team."],
  RP404: [404, NOT_FOUND],
  RP409: [409, "Finish every checklist item first."],
  RP410: [409, "Setup is already finished."],
  RP420: [404, "Alert not found."],
  RP421: [409, "This alert is already resolved."],
  RP422: [403, "Only the owner of this alert can do that."],
  RP423: [409, "Acknowledge this alert first."],
  RP424: [400, "Choose another nurse or doctor from this patient's care team."],
  RP430: [400, "Nothing to change."],
  RP431: [409, "Resolve the open alert for this measurement first."],
  RP432: [409, "Their own baseline is already in use."],
  RP440: [409, "This message is no longer failed."],
  RP450: [409, "This patient code is already in use"],
  RP451: [400, "Patient code must be P- followed by 4 to 6 digits"],
  RP460: [400, "Email must be a valid email address"],
  RP461: [409, "This email is already used by another patient."],
  RP462: [409, "This email belongs to a staff account."],
  RP463: [409, "This patient already signs in with their email."],
};

/** `unwrap` for staff calls. */
export function careData<T>(result: { data: T; error: { code?: string; message: string } | null }): T {
  const refusal = REFUSALS[result.error?.code ?? ""];
  if (refusal) {
    throw new AppError(...refusal);
  }
  return unwrap(result);
}

/** A malformed id is an unknown patient, not a database error. */
export function patientId(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new AppError(404, NOT_FOUND);
  }
  return value;
}

export function ageOn(dateOfBirth: string | null): number | null {
  if (!dateOfBirth) {
    return null;
  }
  const today = dayKey(new Date());
  const years = Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  return today.slice(5) < dateOfBirth.slice(5) ? years - 1 : years;
}

/** "3 December" from a YYYY-MM-DD day. */
export const dayLabel = (day: string) =>
  formatDate(new Date(`${day}T12:00:00+05:30`), { day: "numeric", month: "long" });

/** "Today 09:12" or "3 December, 09:12", in India. */
export function formatWhen(value: string): string {
  const date = new Date(value);
  const time = date.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
  return dayKey(date) === daysAgo(0)
    ? `Today ${time}`
    : `${formatDate(date, { day: "numeric", month: "long" })}, ${time}`;
}

export type DayRow = {
  day: string;
  resting_hr: number | null;
  spo2_overnight: number | null;
  breathing_rate: number | null;
  sleep_minutes: number | null;
};

/** Days of the last 14 that carry at least one of the four baseline readings (BR-22). */
export const validDays = (rows: DayRow[]) =>
  Math.min(
    rows.filter(
      (row) =>
        row.day >= daysAgo(BASELINE.WINDOW) &&
        [row.resting_hr, row.spo2_overnight, row.breathing_rate, row.sleep_minutes].some((value) => value !== null),
    ).length,
    BASELINE.WINDOW,
  );

/** An embedded row that belongs to the patient alone may come back as one object or a list. */
export const one = <T>(value: T | T[] | null): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);
