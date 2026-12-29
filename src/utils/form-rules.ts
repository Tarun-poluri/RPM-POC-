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
export const isMobile = (value: string) => MOBILE_PATTERN.test(value);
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

/** Custom rules for `simple-react-validator`, used by name, e.g. `"required|person_name"`. */
export const FORM_RULES = {
  person_name: { message: "Use letters only, at least 2.", rule: isName },
  not_blank: { message: "This can't be only spaces.", rule: isFilled },
  birth_date: { message: `Enter a real date of birth. Age ${AGE.MIN} to ${AGE.MAX}.`, rule: isBirthDate },
  mobile: { message: "Enter a 10-digit mobile number starting 6, 7, 8 or 9.", rule: isMobile },
  otp: { message: "Enter the 6-digit code.", rule: isCode },
  spo2: { message: `SpO2 should be a number from ${SPO2.MIN} to ${SPO2.MAX}.`, rule: isSpo2 },
};
