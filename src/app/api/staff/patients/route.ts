import { isValidPhoneNumber } from "libphonenumber-js";
import { created, ok, readBody } from "@/server/api-response";
import { addPatient, listPatients } from "@/server/care/patient-service";
import { AppError } from "@/server/errors/app-error";
import { withErrorHandler } from "@/server/errors/error-handler";
import { MOBILE_PATTERN, NEW_PATIENT_CODE_PATTERN, REMINDER_OPTIONS } from "@/utils/constant";

export const GET = withErrorHandler(async () => ok(await listPatients()));

export const POST = withErrorHandler(async (request) => {
  const body = await readBody(request);
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const refuse = (message: string) => new AppError(400, message);
  const [name, mobile, dateOfBirth, reminderTime, doctorId, watchLoan, patientCode] = [
    body.name,
    body.mobile,
    body.dateOfBirth,
    body.reminderTime,
    body.doctorId,
    body.watchLoan,
    body.patientCode,
  ].map(text);

  // The same rules and messages as the form.
  if (!name) {
    throw refuse("Full name is required");
  }
  if (!/^\p{L}[\p{L}\p{M} .'-]+$/u.test(name)) {
    throw refuse("Full name must be at least 2 letters, with no numbers");
  }
  if (name.length > 100) {
    throw refuse("Full name is too long");
  }
  if (!mobile) {
    throw refuse("Mobile number is required");
  }
  const isMobile = mobile.startsWith("+91") ? MOBILE_PATTERN.test(mobile.slice(3)) : isValidPhoneNumber(mobile);
  if (!mobile.startsWith("+") || !isMobile) {
    throw refuse("Mobile number must be a valid number for the chosen country");
  }
  // Codes go into messages, so nothing but the code's own shape is taken.
  if (patientCode && !NEW_PATIENT_CODE_PATTERN.test(patientCode)) {
    throw refuse("Patient code must be P- followed by 4 to 6 digits");
  }
  if (!dateOfBirth) {
    throw refuse("Date of birth is required");
  }
  // The round trip rejects days that do not exist, such as 30 February.
  const birth = new Date(`${dateOfBirth}T00:00:00Z`);
  const isDay = !Number.isNaN(birth.getTime()) && birth.toISOString().startsWith(`${dateOfBirth}T`);
  const age = (Date.now() - birth.getTime()) / (365.25 * 86_400_000);
  if (!isDay || age < 18 || age > 110) {
    throw refuse("Date of birth must be a real date, for an age of 18 to 110");
  }
  if (!REMINDER_OPTIONS.some((option) => option.value === reminderTime)) {
    throw refuse("Reminder time is required");
  }
  if (!/^[0-9a-f-]{36}$/i.test(doctorId)) {
    throw refuse("Doctor is required");
  }
  if (watchLoan.length > 100) {
    throw refuse("Watch on loan is too long");
  }
  if (body.hasGarminPhone !== true) {
    throw refuse("Garmin Connect check is required");
  }

  const patient = await addPatient({
    name,
    mobile,
    dateOfBirth,
    reminderTime,
    doctorId,
    watchLoan,
    hasGarminPhone: true,
    patientCode: patientCode.toUpperCase(),
  });
  return created(patient, `${patient.code} added. Sign-up link recorded in test mode, not sent.`);
});
