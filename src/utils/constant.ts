export const PUBLIC_PATH = {
  START: "/",
  LOGIN: "/login",
  SIGNUP: "/signup",
  STAFF_LOGIN: "/staff/sign-in",
  STAFF_CODE: "/staff/code",
  STAFF_INVITE: "/staff/invite",
};

export const PATIENT_PATH = {
  CONSENT: "/patient/consent",
  DETAILS: "/patient/details",
  HEALTH: "/patient/health",
  WATCH: "/patient/watch",
  LINK_WATCH: "/patient/link-watch",
  CONSENT_NOTICE: "/patient/consent-notice",
  HOME: "/patient/home",
  CHECKIN: "/patient/check-in",
  CALL_NOW: "/patient/call-now",
  SAVED: "/patient/saved",
  PROGRESS: "/patient/progress",
  PROFILE: "/patient/profile",
};

export const NURSE_PATH = {
  HOME: "/nurse/today",
  ALERT: "/nurse/alert",
  PATIENTS: "/nurse/patients",
  ADD_PATIENT: "/nurse/patients/add",
};

export const DOCTOR_PATH = {
  HOME: "/doctor/today",
  ALERT: "/doctor/alert",
  LIMITS: "/doctor/limits",
  PATIENTS: "/doctor/patients",
  ADD_PATIENT: "/doctor/patients/add",
};

export const CLINIC_ADMIN_PATH = {
  HOME: "/clinic-admin/team",
  ON_CALL: "/clinic-admin/on-call",
  ACCESS: "/clinic-admin/access",
};

export const PLATFORM_ADMIN_PATH = {
  HOME: "/platform-admin/status",
  TESTS: "/platform-admin/tests",
};

export const EMERGENCY_NUMBERS = ["112", "108"];
export const EMERGENCY_NOTICE = "Not an emergency service - call 112/108";
/** Placeholder until the clinic confirms its number. */
export const CLINIC_PHONE = "[CLINIC NUMBER]";

export const pagePerOptions = [5, 10, 25];
export const limit = 10;
