import type { Trend } from "@/types/ui-type";

/** `fetchedAt` lets the store tell which copy of the data is newer. */
interface Snapshot {
  fetchedAt: number;
}

export interface Watch {
  linked: boolean;
  /** Latest day with a watch reading, as YYYY-MM-DD. */
  lastReadingDay: string | null;
}

export interface FamilyMember {
  name: string;
  relationship: string;
  phone: string;
}

export interface HealthAnswers {
  breathlessness: number;
  conditions: string[];
  oxygen: string;
  smoking: string;
}

export interface Medicine {
  id: string;
  name: string;
  schedule: string;
}

export interface PatientProfile extends Snapshot {
  name: string;
  firstName: string;
  initials: string;
  code: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  city: string;
  email: string;
  /** HH:MM, 24 hour. */
  reminderTime: string;
  careTeam: string;
  clinicPhone: string;
  setupCompleted: boolean;
  consentedOn: string | null;
  family: FamilyMember | null;
  health: HealthAnswers | null;
  medicines: Medicine[];
  watch: Watch;
  /** An SpO2 entered below this is urgent for this patient. */
  criticalSpo2: number;
}

export type ReadingStatus = "within" | "outside" | "unknown";

export interface PatientHome extends Snapshot {
  firstName: string;
  greeting: string;
  today: string;
  checkedInToday: boolean;
  checkinDays: number;
  nightsWorn: number;
  readings: ReadingStatus;
  clinicPhone: string;
  watch: Watch;
}

export type DayStatus = "same" | "worse" | "missed";

export interface CheckinDay {
  date: string;
  day: number;
  status: DayStatus;
}

export interface PatientTrend extends Trend {
  status: ReadingStatus;
  statusLabel: string;
}

export interface PatientProgress extends Snapshot {
  period: string;
  days: CheckinDay[];
  trends: PatientTrend[];
  steps: { average: number; previous: number | null } | null;
}

export interface CheckinSummary extends Snapshot {
  answers: { label: string; value: string }[];
}

export interface CheckinInput {
  breathing: "same" | "worse" | "much_worse";
  phlegmChanged: boolean;
  inhalerMore: boolean;
  fever: boolean;
  spo2: number | null;
  byFamily: boolean;
  note: string;
}

export interface DetailsInput {
  name: string;
  dateOfBirth: string;
  gender: string;
  city: string;
  reminderTime: string;
  family: FamilyMember | null;
}
