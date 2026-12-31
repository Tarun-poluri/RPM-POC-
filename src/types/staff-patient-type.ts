import type { LIMIT_RULES } from "@/utils/constant";
import type { LookupOption } from "./clinic-type";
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
  /** Days with watch data in the baseline window. */
  validDays: number;
  /** At least one measurement has a baseline. */
  isBaselineActive: boolean;
  isSettingUp: boolean;
};

/** `windowDays` and `minDays`: what a baseline needs, from the thresholds version. */
export type PatientList = { teamName: string; windowDays: number; minDays: number; patients: PatientListItem[] };

/** What the add-patient form offers. */
export type NewPatientOptions = {
  careTeam: string;
  doctors: { id: string; name: string }[];
  reminderTimes: LookupOption[];
};

/** What the add-patient form sends. */
export type NewPatientInput = {
  name: string;
  email: string;
  dateOfBirth: string;
  reminderTime: string;
  doctorId: string;
  watchLoan: string;
  hasGarminPhone: boolean;
  /** Blank takes the next automatic code. */
  patientCode: string;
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
  windowDays: number;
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
  windowDays: number;
  minDays: number;
  measures: BaselineMeasure[];
  excluded: { label: string; value: string }[];
};

/** What the "exclude from baseline" form sends. Days are YYYY-MM-DD. */
export type ExclusionInput = { from: string; to: string; reason: string };

export type LimitRule = (typeof LIMIT_RULES)[number]["rule"];

/** One rule on the limits screen. */
export type PatientLimit = {
  rule: LimitRule;
  measure: string;
  source: string;
  /** What `limit` is measured in. */
  unit: string;
  min: number;
  max: number;
  /** False for the critical SpO2, which fires on one reading. */
  hasDays: boolean;
  clinicDefault: string;
  /** The patient's own limit, or null on the clinic default. */
  own: { limit: number; days: number | null; setBy: string } | null;
};

/** One measurement's starting baseline. */
export type StartingBaseline = {
  measure: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  /** Their own days give a baseline, so no starting value applies. */
  hasOwnBaseline: boolean;
  /** The doctor's value in words, when one is standing in. */
  current: string | null;
};

export type LimitChangeEntry = { id: string; title: string; detail: string };

export type PatientLimits = {
  patientId: string;
  fetchedAt: number;
  code: string;
  name: string;
  version: number;
  isSignedOff: boolean;
  limits: PatientLimit[];
  starting: StartingBaseline[];
  history: LimitChangeEntry[];
};

/** A rule given back to the clinic default has no `limit` or `days`. */
export type LimitChange = { rule: LimitRule; useDefault: boolean; limit?: number; days?: number };
export type LimitsInput = { changes: LimitChange[]; reason: string };
export type StartingBaselineInput = { measure: string; value: number; reason: string };

export type StaffTask = { id: string; label: string; since: string };

export type PatientDetail = {
  id: string;
  code: string;
  name: string;
  summary: string;
  /** Empty for a record added before patients were known by email. */
  email: string;
  /** True until the patient signs in with their email. */
  canEditEmail: boolean;
  isSettingUp: boolean;
  isLinked: boolean;
  /** When watch data last arrived. Null before any. */
  lastWatchData: string | null;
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
