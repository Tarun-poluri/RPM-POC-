import type { Trend } from "./ui-type";

/** One row of a care team's patient list. */
export type PatientListItem = {
  id: string;
  code: string;
  name: string;
  age: number | null;
  /** "Today 09:12" or "3 December, 09:12". Null before the first check-in. */
  lastCheckin: string | null;
  checkinNote: string;
  lastWatchData: string | null;
  isLinked: boolean;
  /** Days with watch data in the last 14. */
  validDays: number;
  /** At least one measurement has a baseline. */
  isBaselineActive: boolean;
  isSettingUp: boolean;
};

export type PatientList = { teamName: string; patients: PatientListItem[] };

/** What the add-patient form offers. */
export type NewPatientOptions = { careTeam: string; doctors: { id: string; name: string }[] };

/** What the add-patient form sends. */
export type NewPatientInput = {
  name: string;
  /** E.164, e.g. "+919000000001". */
  mobile: string;
  dateOfBirth: string;
  reminderTime: string;
  doctorId: string;
  watchLoan: string;
  hasGarminPhone: boolean;
};

export type CreatedPatient = { id: string; code: string };

export type ChecklistItem = { key: string; label: string; note: string; done: boolean };

export type Onboarding = {
  patientId: string;
  /** Steps the patient does on their own phone. */
  phone: ChecklistItem[];
  /** Steps the nurse ticks. */
  nurse: ChecklistItem[];
  isFinished: boolean;
  fetchedAt: number;
};

export type PatientSetup = {
  id: string;
  code: string;
  name: string;
  /** Label and value pairs entered when the patient was added. */
  details: { label: string; value: string }[];
  /** When the sign-up link was recorded. Nothing is sent in test mode. */
  signupLinkAt: string | null;
  onboarding: Onboarding;
};

export type StaffCheckin = {
  id: string;
  at: string;
  answers: string;
  spo2: number | null;
  byFamily: boolean;
  note: string;
};

export type WatchDay = {
  day: string;
  spo2: string;
  restingHr: string;
  breathingRate: string;
  sleep: string;
  steps: string;
};

export type StaffAlert = {
  id: string;
  level: "urgent" | "review";
  status: "open" | "acknowledged" | "resolved";
  rule: string;
  /** The values that fired the rule. */
  values: string;
  /** When those values were recorded. */
  window: string;
  /** Whose limits applied: the clinic default or the patient's own. */
  limits: string;
  openedAt: string;
  /** When a check-in raised it from Review to Urgent. */
  raisedAt: string | null;
  /** Who acknowledged it or was handed it. Null while open. */
  owner: string | null;
  /** How it was resolved, in words. */
  outcome: string | null;
};

/** One watch measurement against the patient's own usual range. */
export type BaselineMeasure = {
  key: string;
  label: string;
  isActive: boolean;
  validDays: number;
  /** The usual range in words. Empty while there is no baseline. */
  usual: string;
  /** The day an open alert holds the baseline at. */
  frozenSince: string | null;
  /** Null without watch data. */
  chart: Pick<Trend, "points" | "band" | "description"> | null;
};

export type PatientBaseline = {
  patientId: string;
  fetchedAt: number;
  /** YYYY-MM-DD in India: the latest day that can be left out. */
  today: string;
  isActive: boolean;
  validDays: number;
  measures: BaselineMeasure[];
  excluded: { label: string; value: string }[];
};

/** What the "exclude from baseline" form sends. Days are YYYY-MM-DD. */
export type ExclusionInput = { from: string; to: string; reason: string };

export type StaffTask = { id: string; label: string; since: string };

export type PatientDetail = {
  id: string;
  code: string;
  name: string;
  summary: string;
  phone: string;
  isSettingUp: boolean;
  isLinked: boolean;
  /** Clinic default limits, or which are the patient's own. */
  limits: string;
  baseline: PatientBaseline;
  alerts: StaffAlert[];
  tasks: StaffTask[];
  details: { label: string; value: string }[];
  health: { label: string; value: string }[];
  medicines: { label: string; value: string }[];
  checkins: StaffCheckin[];
  watchDays: WatchDay[];
};
