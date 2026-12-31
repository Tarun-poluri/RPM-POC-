import "server-only";
import { activeValues, readLookups } from "@/server/clinic/lookups";
import { AppError } from "@/server/errors/app-error";
import { requirePatient } from "@/server/patient/context";
import type { Lookups } from "@/types/clinic-type";
import type { CheckinInput, DetailsInput, HealthAnswers } from "@/types/patient-type";
import { AGE, LIMITS, SPO2 } from "@/utils/constant";
import { isEmail } from "@/server/patient/auth-validation";

type Body = Record<string, unknown>;

const isFilled = (value: string) => value.trim().length > 0;
/** Letters in any language, with spaces, dots, apostrophes and hyphens. */
const isName = (value: string) => /^\p{L}[\p{L}\p{M} .'-]+$/u.test(value.trim());
const yearsAgo = (years: number) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
};
const isBirthDate = (value: string) => {
  // The round trip rejects days that do not exist, such as 30 February.
  const date = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) {
    return false;
  }
  return value >= yearsAgo(AGE.MAX) && value <= yearsAgo(AGE.MIN);
};

const invalid = (message: string) => new AppError(400, message);

function text(value: unknown, label: string, max: number, rule: (text: string) => boolean = isFilled): string {
  if (typeof value !== "string" || value.length > max || !rule(value)) {
    throw invalid(`Check the ${label}.`);
  }
  return value.trim();
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (!allowed.includes(value as T)) {
    throw invalid(`Choose the ${label}.`);
  }
  return value as T;
}

function flag(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw invalid(`Answer the ${label} question.`);
  }
  return value;
}

/** The choices a patient's answers are checked against. Only a signed-in patient reaches them. */
export async function patientChoices() {
  const { supabase } = await requirePatient();
  return readLookups(supabase);
}

export const parseReminder = (body: Body, choices: Lookups) =>
  oneOf(body.reminderTime, activeValues(choices.reminder_time), "reminder time");

export function parseDetails(body: Body, choices: Lookups): DetailsInput {
  const dateOfBirth = text(body.dateOfBirth, "date of birth", 10, isBirthDate);
  const family = body.family as Body | null | undefined;
  return {
    name: text(body.name, "name", LIMITS.NAME, isName),
    dateOfBirth,
    gender: oneOf(body.gender, activeValues(choices.gender), "gender"),
    city: text(body.city, "city or town", LIMITS.CITY, isName),
    reminderTime: parseReminder(body, choices),
    family: family
      ? {
          name: text(family.name, "family member's name", LIMITS.NAME, isName),
          relationship: text(family.relationship, "relationship", LIMITS.RELATIONSHIP, isName),
          email: text(family.email, "family member's email", LIMITS.EMAIL, isEmail).toLowerCase(),
        }
      : null,
  };
}

export function parseHealth(body: Body, choices: Lookups): HealthAnswers {
  const { breathlessness } = body;
  // A number only: null or "" would otherwise be stored as the first answer.
  if (typeof breathlessness !== "number" || !activeValues(choices.breathlessness).includes(String(breathlessness))) {
    throw invalid("Choose when you get breathless.");
  }
  if (!Array.isArray(body.conditions) || !body.conditions.length) {
    throw invalid("Choose your other conditions.");
  }
  return {
    breathlessness,
    conditions: body.conditions.map((item) => oneOf(item, activeValues(choices.condition), "conditions")),
    oxygen: oneOf(body.oxygen, activeValues(choices.oxygen), "oxygen answer"),
    smoking: oneOf(body.smoking, activeValues(choices.smoking), "smoking answer"),
  };
}

export const parseMedicine = (body: Body) => ({
  name: text(body.name, "medicine name", LIMITS.MEDICINE),
  schedule: text(body.schedule, "how often you take it", LIMITS.MEDICINE),
});

export function parseWatch(body: Body) {
  return { linked: flag(body.linked, "watch") };
}

export function parseCheckin(body: Body, choices: Lookups): CheckinInput {
  const spo2 = body.spo2 === null || body.spo2 === undefined ? null : Number(body.spo2);
  // A typing check only, not a clinical limit (OQ-17).
  if (spo2 !== null && !(Number.isInteger(spo2) && spo2 >= SPO2.MIN && spo2 <= SPO2.MAX)) {
    throw invalid(`SpO2 must be a number from ${SPO2.MIN} to ${SPO2.MAX}`);
  }
  if (typeof body.note === "string" && body.note.length > LIMITS.NOTE) {
    throw invalid("The note is too long.");
  }
  return {
    breathing: oneOf(
      body.breathing,
      activeValues(choices.breathing) as CheckinInput["breathing"][],
      "breathing answer",
    ),
    phlegmChanged: flag(body.phlegmChanged, "phlegm"),
    inhalerMore: flag(body.inhalerMore, "inhaler"),
    fever: flag(body.fever, "fever"),
    spo2,
    byFamily: body.byFamily === true,
    note: typeof body.note === "string" ? body.note.trim() : "",
  };
}
