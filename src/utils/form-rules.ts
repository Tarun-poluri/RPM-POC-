import { isValidPhoneNumber } from "libphonenumber-js";
import { CODE_PATTERN, MOBILE_PATTERN } from "@/utils/constant";

/**
 * Field rules shared by the forms (`simple-react-validator`) and the endpoints.
 * The limits are placeholders: the checks on date of birth and phone numbers are not decided (OQ-34).
 */
export const LIMITS = { NAME: 100, CITY: 100, RELATIONSHIP: 40, MEDICINE: 100, EMAIL: 100, NOTE: 500 };
export const AGE = { MIN: 18, MAX: 110 };
export const SPO2 = { MIN: 50, MAX: 100 };

/** Letters in any language, with spaces, dots, apostrophes and hyphens. */
const NAME_PATTERN = /^\p{L}[\p{L}\p{M} .'-]+$/u;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** YYYY-MM-DD of the day `years` years before today. */
export const yearsAgo = (years: number) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
};

export const isName = (value: string) => NAME_PATTERN.test(value.trim());
export const isFilled = (value: string) => value.trim().length > 0;
/** A number in E.164 form, e.g. "+919000000001". */
export const isMobile = (value: string) => {
  if (!value.startsWith("+")) {
    return false;
  }
  return value.startsWith("+91") ? MOBILE_PATTERN.test(value.slice(3)) : isValidPhoneNumber(value);
};
export const isCode = (value: string) => CODE_PATTERN.test(value);

export const isBirthDate = (value: string) => {
  // The round trip rejects days that do not exist, such as 30 February.
  const date = new Date(`${value}T00:00:00Z`);
  if (!DATE_PATTERN.test(value) || Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) {
    return false;
  }
  return value >= yearsAgo(AGE.MAX) && value <= yearsAgo(AGE.MIN);
};

export const isSpo2 = (value: string) =>
  /^\d+$/.test(value) && Number(value) >= SPO2.MIN && Number(value) <= SPO2.MAX;

/** What follows the input's label when a rule fails, e.g. "Mobile number is required". */
export const FORM_MESSAGES = {
  required: "is required",
  accepted: "is required",
  not_blank: "is required",
  email: "must be a valid email address",
  max: "is too long",
  person_name: "must be at least 2 letters, with no numbers",
  birth_date: `must be a real date, for an age of ${AGE.MIN} to ${AGE.MAX}`,
  mobile: "must be a valid number for the chosen country",
  otp: "must be 6 digits",
  spo2: `must be a number from ${SPO2.MIN} to ${SPO2.MAX}`,
};

const custom = (name: keyof typeof FORM_MESSAGES, rule: (value: string) => boolean) => ({
  message: FORM_MESSAGES[name],
  rule,
});

/** Custom rules for `simple-react-validator`, used by name, e.g. `"required|person_name"`. */
export const FORM_RULES = {
  person_name: custom("person_name", isName),
  not_blank: custom("not_blank", isFilled),
  birth_date: custom("birth_date", isBirthDate),
  mobile: custom("mobile", isMobile),
  otp: custom("otp", isCode),
  spo2: custom("spo2", isSpo2),
};
