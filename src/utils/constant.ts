export const PUBLIC_PATH = {
  START: "/",
  LOGIN: "/login",
  SIGNUP: "/signup",
  STAFF_LOGIN: "/staff/sign-in",
  /** Clinic and platform admins only. Not linked from the sign-in page. */
  STAFF_SIGNUP: "/staff/sign-up",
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
  PATIENTS: "/nurse/patients",
  ADD_PATIENT: "/nurse/patients/add",
};

export const DOCTOR_PATH = {
  HOME: "/doctor/today",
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
/** The platform admin's screens. None of these carries clinical data. */
export const PLATFORM_ADMIN_API = {
  /** Services, queue and failed messages. Reading it is not activity (BR-78). */
  STATUS: "/api/platform-admin/status",
  /** POST sends a failed message through the adapter again. */
  retry: (id: string) => `/api/platform-admin/messages/${id}/retry`,
  /** The newest stored run of the scenarios. */
  TESTS: "/api/platform-admin/tests",
};
export const STAFF_API = {
  SIGN_IN: "/api/staff/auth/sign-in",
  SIGN_UP: "/api/staff/auth/sign-up",
  SIGN_OUT: "/api/staff/auth/sign-out",
  /** GET: who is signed in. POST: the user is active. */
  SESSION: "/api/staff/session",
  /** The nurse's and doctor's Today screen. Reading it is not activity (BR-78). */
  TODAY: "/api/staff/today",
};

/** The signed-in user's own notices, whatever their role. Reading them is not activity (BR-78). */
export const NOTIFICATION_API = {
  LIST: "/api/notifications",
  /** POST marks `{ ids }`, or `{ all: true }`, as read. */
  READ: "/api/notifications/read",
};

/** The clinic admin's staff list. */
export const TEAM_API = {
  LIST: "/api/clinic-admin/team",
  member: (id: string) => `/api/clinic-admin/team/${id}`,
  /** PUT keeps the care team's clinic email, which its patients write to. */
  careTeam: (id: string) => `/api/clinic-admin/care-teams/${id}`,
};
/** The clinic admin's rota and holiday list. */
export const ON_CALL_API = {
  DATA: "/api/clinic-admin/on-call",
  SHIFTS: "/api/clinic-admin/on-call/shifts",
  shift: (id: string) => `/api/clinic-admin/on-call/shifts/${id}`,
  HOLIDAYS: "/api/clinic-admin/on-call/holidays",
  holiday: (day: string) => `/api/clinic-admin/on-call/holidays/${day}`,
};
/** A rota day runs from this India time to the same time next day. */
export const ON_CALL_DAY_STARTS = "09:00";
/** How many rota days the screen checks for gaps. */
export const ON_CALL_DAYS_SHOWN = 14;
export const ON_CALL_SHIFT_MAX_DAYS = 366;
export const HOLIDAY_NAME_LIMIT = 60;
/** The only roles the Team screen creates and deactivates. */
export const TEAM_ROLES = ["nurse", "doctor"] as const;
/** The only roles the sign-up page creates. */
export const ADMIN_SIGNUP_ROLES = ["clinic_admin", "platform_admin"] as const;
/** At least 8 characters with a letter and a number. 72 is the most Auth reads. */
export const PASSWORD_PATTERN = /^(?=.*\p{L})(?=.*\d).{8,72}$/u;

/** A patient code staff may enter when adding a patient. Stored with an upper-case P. */
export const NEW_PATIENT_CODE_PATTERN = /^[Pp]-\d{4,6}$/;

/** Patients of the signed-in nurse or doctor's care team. */
export const STAFF_PATIENT_API = {
  LIST: "/api/staff/patients",
  OPTIONS: "/api/staff/patients/options",
  detail: (id: string) => `/api/staff/patients/${id}`,
  /** PUT adds or corrects the email of a patient who has no login yet. */
  email: (id: string) => `/api/staff/patients/${id}/email`,
  /** What the checklist page shows. Reading it is recorded as opening the page. */
  setup: (id: string) => `/api/staff/patients/${id}/setup`,
  /** The checklist alone: read to keep it current, and written by ticking. */
  onboarding: (id: string) => `/api/staff/patients/${id}/onboarding`,
  finish: (id: string) => `/api/staff/patients/${id}/onboarding/finish`,
  baselineExclusions: (id: string) => `/api/staff/patients/${id}/baseline/exclusions`,
  /** GET: the patient's limits. PUT: a doctor changes them. */
  limits: (id: string) => `/api/staff/patients/${id}/limits`,
  startingBaseline: (id: string) => `/api/staff/patients/${id}/limits/starting-baseline`,
};

/** A patient's page and checklist page, under `NURSE_PATH.PATIENTS` or `DOCTOR_PATH.PATIENTS`. */
export const patientPath = (patients: string, id: string) => `${patients}/${id}`;
export const patientSetupPath = (patients: string, id: string) => `${patients}/${id}/setup`;
/** A doctor's limits page for one patient. */
export const patientLimitsPath = (id: string) => `${DOCTOR_PATH.PATIENTS}/${id}/limits`;

/** A patient list's alert pages. */
const ALERT_ROOTS: Record<string, string> = {
  [NURSE_PATH.PATIENTS]: "/nurse/alert",
  [DOCTOR_PATH.PATIENTS]: "/doctor/alert",
};
export const alertPath = (patients: string, id: string) => `${ALERT_ROOTS[patients]}/${id}`;

/** One alert, and what its owner does with it. */
export const STAFF_ALERT_API = {
  detail: (id: string) => `/api/staff/alerts/${id}`,
  acknowledge: (id: string) => `/api/staff/alerts/${id}/acknowledge`,
  handover: (id: string) => `/api/staff/alerts/${id}/handover`,
  resolve: (id: string) => `/api/staff/alerts/${id}/resolve`,
};
/** How an alert can be resolved (BR-51). The database accepts these values only. */
export const ALERT_OUTCOMES = [
  { value: "called_no_action", label: "Called patient, no action needed" },
  { value: "self_management", label: "Advised rescue medicine or self-management plan" },
  { value: "clinic_visit", label: "Asked to visit the clinic" },
  { value: "emergency_care", label: "Sent to emergency care" },
  { value: "false_alarm", label: "False alarm or device problem" },
  { value: "unreachable", label: "Patient could not be reached" },
] as const;

/** A baseline needs this many days with watch data out of the last `WINDOW` (BR-23, BR-24). */
export const BASELINE = {
  WINDOW: 14,
  MIN_DAYS: 10,
  /** Days that can be left out in one go. */
  MAX_EXCLUDED_DAYS: 31,
  REASON_MAX: 200,
  EXCLUDED_LIST_LIMIT: 31,
};
/**
 * The watch measurements a baseline is built for (BR-22). `min` and `max` bound a doctor's starting value;
 * they are unsigned placeholders, checked again by the database.
 */
export const BASELINE_MEASURES = [
  { key: "spo2_overnight", label: "Overnight SpO2", unit: "%", entry: "%", min: 70, max: 100 },
  { key: "resting_hr", label: "Resting heart rate", unit: "", entry: "beats a minute", min: 30, max: 180 },
  { key: "breathing_rate", label: "Breathing rate", unit: "", entry: "breaths a minute", min: 5, max: 40 },
  { key: "sleep_minutes", label: "Sleep", unit: "", entry: "minutes", min: 60, max: 900 },
] as const;

/**
 * The limits a doctor can change for one patient. A baseline limit is how far from their usual a day
 * must be. The ranges are unsigned placeholders, checked again by the database.
 */
export const LIMIT_RULES = [
  { rule: "watch_spo2", measure: "Overnight SpO2", source: "From the watch", kind: "watch", unit: "%", min: 70, max: 99 },
  { rule: "watch_resting_hr", measure: "Resting heart rate", source: "From the watch", kind: "watch", unit: "beats a minute", min: 50, max: 180 },
  { rule: "watch_breathing_rate", measure: "Breathing rate", source: "From the watch", kind: "watch", unit: "breaths a minute", min: 10, max: 40 },
  { rule: "critical_spo2", measure: "SpO2 entered by patient", source: "Own oximeter, Urgent", kind: "critical", unit: "%", min: 70, max: 95 },
  { rule: "baseline_spo2", measure: "Overnight SpO2 against their usual", source: "Personal baseline", kind: "baseline", unit: "points", min: 1, max: 15 },
  { rule: "baseline_resting_hr", measure: "Resting heart rate against their usual", source: "Personal baseline", kind: "baseline", unit: "beats a minute", min: 3, max: 60 },
  { rule: "baseline_breathing_rate", measure: "Breathing rate against their usual", source: "Personal baseline", kind: "baseline", unit: "breaths a minute", min: 1, max: 20 },
  { rule: "baseline_sleep", measure: "Sleep against their usual", source: "Personal baseline", kind: "baseline", unit: "minutes", min: 30, max: 360 },
] as const;
/** Days in a row a limit can ask for. The rules look back 7 days, and one day never fires (BR-11). */
export const LIMIT_DAYS = { MIN: 2, MAX: 7 };
export const LIMIT_REASON_MAX = 200;

/** How often the setup checklist reads the patient's progress. */
export const CHECKLIST_REFRESH_MS = 5000;

/** What the nurse ticks during the visit (FEAT-10). The database accepts these keys only. */
export const NURSE_CHECKLIST_ITEMS = [
  { key: "garmin_phone", label: "Phone runs Garmin Connect", note: "" },
  { key: "garmin_account", label: "Garmin account created", note: "The patient's own account" },
  { key: "watch_paired", label: "Watch paired with Garmin Connect", note: "" },
  { key: "spo2_sleep", label: 'SpO2 set to "During Sleep"', note: "" },
  { key: "battery_off", label: "Battery optimisation turned off for Garmin Connect", note: "" },
  { key: "habits", label: "Taught three habits", note: "Daily check-in, charging routine, when to call 112/108" },
] as const;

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

export const SESSION_ENDED_PARAM = "session";
/** `SESSION_ENDED_PARAM` value after the 30-minute limit. */
export const SESSION_IDLE = "idle";
/** Tells the sign-in screen, after the full page load, that the 30-minute limit ended the session. */
export const IDLE_NOTICE_KEY = "rpm-idle";
/** Carries the sign-out message across the full page load, for the sign-in screen to show. */
export const SIGNED_OUT_NOTICE_KEY = "rpm-signed-out";

export const PATIENT_API = {
  REFRESH: "/api/patient/auth/refresh",
  SIGN_IN: "/api/patient/auth/sign-in",
  SIGN_UP: "/api/patient/auth/sign-up",
  SIGN_OUT: "/api/patient/auth/sign-out",
};

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Called by the watch data provider, with no session. It checks a signature instead (BR-01). */
export const WEBHOOK_API = { ROOK: "/api/webhooks/rook" };
export const ROOK_SIGNATURE_HEADER = "x-rook-signature";
/** Largest webhook body read, in characters. */
export const ROOK_MAX_BODY = 100_000;
/** How far ahead of our clock an event may be dated. */
export const ROOK_CLOCK_SKEW_MS = 10 * 60 * 1000;
/** The watch values an event may carry. The bounds only reject impossible numbers; they are not clinical limits. */
export const WATCH_VALUES = {
  resting_hr: { min: 20, max: 250 },
  spo2_overnight: { min: 50, max: 100 },
  breathing_rate: { min: 4, max: 60 },
  sleep_minutes: { min: 0, max: 1440 },
  steps: { min: 0, max: 200_000 },
} as const;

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

/** Field limits. Placeholders: the checks on date of birth are not decided (OQ-34). */
export const LIMITS = { NAME: 100, CITY: 100, RELATIONSHIP: 40, MEDICINE: 100, EMAIL: 100, NOTE: 500, WATCH: 100 };
export const AGE = { MIN: 18, MAX: 110 };
export const SPO2 = { MIN: 50, MAX: 100 };

/** The alert rules, as staff read them. The keys are what the database stores. */
export const ALERT_RULES: Record<string, string> = {
  red_flag: "Red-flag answer in a check-in",
  critical_spo2: "SpO2 entered by the patient below the critical limit",
  watch_spo2: "Overnight SpO2 below the limit",
  watch_resting_hr: "Resting heart rate above the limit",
  watch_breathing_rate: "Breathing rate above the limit",
  baseline_spo2: "Overnight SpO2 far below the patient's usual",
  baseline_resting_hr: "Resting heart rate far above the patient's usual",
  baseline_breathing_rate: "Breathing rate far above the patient's usual",
  baseline_sleep: "Sleep far shorter than the patient's usual",
};
export const ALERT_LEVELS = { urgent: "Urgent", review: "Review" } as const;
/** What each escalation step tells the person it reaches, before the patient code. */
export const NOTIFICATION_STEPS: Record<string, string> = {
  urgent_nurse: "Urgent alert",
  urgent_doctor: "Urgent alert not yet acknowledged",
  urgent_on_call: "Urgent alert not yet acknowledged, sent to you as on call",
  review_nurse: "Review alert",
  review_doctor: "Review alert not acknowledged by 11 am",
  urgent_repeat: "New check-in on your alert",
  urgent_reminder: "Your alert is still open 60 minutes after you acknowledged it",
  handover: "Alert handed to you",
};
/** How often screens read new notices, and how many of one kind they list at once. */
export const NOTIFICATION_REFRESH_MS = 10_000;
export const NOTIFICATION_LIST_LIMIT = 20;
/** The most notices one "mark all as read" reaches, and the most ids one call may name. */
export const NOTIFICATION_READ_LIMIT = 500;
/** How long after a check-in it is still listed. */
export const NOTIFICATION_CHECKIN_DAYS = 7;
/** A linked watch silent this long gets a sync nudge. Migration `0026` holds the same. */
export const SYNC_NUDGE_HOURS = 12;

/** The engine needs a look after this long without a heartbeat (BR-98). Migration `0030` holds the same. */
export const HEARTBEAT_STALE_MS = 2 * 60 * 1000;
/** A message still queued after this long means the queue needs a look. */
export const QUEUE_STALE_MS = 5 * 60 * 1000;
export const STATUS_REFRESH_MS = 30 * 1000;
export const MESSAGE_CHANNELS: Record<string, string> = { email: "Email" };
export const ALERT_STATUSES = { open: "Open", acknowledged: "Acknowledged", resolved: "Resolved" } as const;
export const TASK_KINDS: Record<string, string> = {
  data_gap: "No watch data for 24 hours",
  missed_checkins: "No check-in for 2 days or more",
};
/** The pilot's targets, shown beside the dashboard's figures (PRD 1.4). */
export const RESPONSE_TARGETS = { ACK_MINUTES: 10, ACK_PERCENT: 90, FALSE_ALARM_PERCENT: 30 };
/** How many of a patient's alerts their page lists. */
export const ALERT_LIST_LIMIT = 20;

/** The clinic admin's view of the audit log. `code` and `page` narrow it. */
export const AUDIT_API = { LIST: "/api/clinic-admin/audit" };
export const AUDIT_PAGE_SIZE = 50;
/** A patient code, e.g. P-0042 or SIM-01. The audit log keeps at most 20 digits of one. */
export const PATIENT_CODE_PATTERN = /^[A-Z]{1,5}-\d{1,20}$/;
