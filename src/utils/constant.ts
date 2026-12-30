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

/** Prefix for every database table and enum. */
export const APP_PREFIX = "rpm";

/** Endpoint paths, relative to `/api`. */
export const PATIENT_API_ROOT = "/api/patient";
export const PATIENT_AUTH_API_ROOT = "/api/patient/auth";

export const STAFF_API_ROOT = "/api/staff";
export const CLINIC_ADMIN_API_ROOT = "/api/clinic-admin";
export const PLATFORM_ADMIN_API_ROOT = "/api/platform-admin";
export const STAFF_AUTH_API_ROOT = "/api/staff/auth";
export const STAFF_API = {
  SIGN_IN: "/api/staff/auth/sign-in",
  SIGN_OUT: "/api/staff/auth/sign-out",
  FACTOR: "/api/staff/auth/factor",
  CODE: "/api/staff/auth/code",
  /** GET: who is signed in. POST: the user is active. */
  SESSION: "/api/staff/session",
};

/** Staff are signed out after this long without activity (BR-78). The database uses the same limit. */
export const STAFF_IDLE_LIMIT_MS = 30 * 60 * 1000;
/** How often activity is reported to the server, at most. */
export const STAFF_ACTIVITY_PING_MS = 60 * 1000;
export const STAFF_ACTIVITY_KEY = "rpm-staff-active";
export const STAFF_ROLE_LABELS = {
  nurse: "Nurse",
  doctor: "Doctor",
  clinic_admin: "Clinic admin",
  platform_admin: "Platform admin",
};

/** Query values on a sign-in address. */
export const REDIRECT_PARAM = "redirect";
export const SESSION_ENDED_PARAM = "session";
/** `SESSION_ENDED_PARAM` value after the 30-minute limit. */
export const SESSION_IDLE = "idle";

export const PATIENT_API = {
  REFRESH: "/api/patient/auth/refresh",
  SEND_CODE: "/api/patient/auth/send-code",
  VERIFY_CODE: "/api/patient/auth/verify-code",
  SIGN_OUT: "/api/patient/auth/sign-out",
};

/** Indian mobile numbers. Other countries are checked by the phone library. */
export const MOBILE_PATTERN = /^[6-9]\d{9}$/;
export const CODE_PATTERN = /^\d{6}$/;

export const PATIENT_DATA_API = {
  PROFILE: "/api/patient/profile",
  DETAILS: "/api/patient/details",
  REMINDER: "/api/patient/reminder",
  CONSENTS: "/api/patient/consents",
  HEALTH: "/api/patient/health",
  MEDICINES: "/api/patient/medicines",
  WATCH: "/api/patient/watch",
  SETUP: "/api/patient/setup",
  HOME: "/api/patient/home",
  PROGRESS: "/api/patient/progress",
  CHECKINS: "/api/patient/checkins",
  LATEST_CHECKIN: "/api/patient/checkins/latest",
};

/** Choices offered on the patient forms. `value` is what is stored. */
export const REMINDER_OPTIONS = [
  { value: "08:00", label: "8:00 am" },
  { value: "09:00", label: "9:00 am" },
  { value: "12:00", label: "12:00 pm" },
  { value: "19:00", label: "7:00 pm" },
];
export const GENDER_OPTIONS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Other" },
  { value: "undisclosed", label: "Prefer not to say" },
];
export const BREATHLESSNESS_OPTIONS = [
  "Only with hard exercise",
  "When hurrying or walking uphill",
  "I walk slower than people my age",
  "I stop after about 100 metres",
  "Too breathless to leave the house",
];
export const CONDITION_OPTIONS = ["Heart disease", "High blood pressure", "Diabetes", "Asthma", "None of these"];
export const OXYGEN_OPTIONS = [
  { value: "no", label: "No" },
  { value: "some_hours", label: "Some hours" },
  { value: "most_of_day", label: "Most of the day" },
];
export const SMOKING_OPTIONS = [
  { value: "never", label: "Never" },
  { value: "stopped", label: "Stopped" },
  { value: "current", label: "Still smoke" },
];
export const BREATHING_OPTIONS = [
  { value: "same", label: "Same as usual" },
  { value: "worse", label: "Worse than usual" },
  { value: "much_worse", label: "Much worse" },
] as const;
export const NOTICE_VERSION = "2026-12";

export const ERROR_MESSAGE = {
  OFFLINE: "No connection. Please try again.",
  UNKNOWN: "Something went wrong. Please try again.",
  SIGNED_OUT: "Please sign in again.",
  FORBIDDEN: "Your account can't open this.",
};
