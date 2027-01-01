import type { LookupOption } from "@/types/clinic-type";
import type { Trend } from "@/types/ui-type";

/** `fetchedAt` lets the store tell which copy of the data is newer. */
interface Snapshot {
  fetchedAt: number;
}

export interface Watch {
  linked: boolean;
  /** Latest day with a watch reading, as YYYY-MM-DD. */
  lastReadingDay: string | null;
  /** False while ROOK is not set up: connecting only records the choice. */
  live: boolean;
}

/** One value and when the watch measured it. */
export interface WatchReading {
  value: number;
  at: string;
}

/** Today's values as the watch's health app last sent them. Null where there are none. */
export interface WatchToday {
  heartRate: WatchReading | null;
  spo2: WatchReading | null;
  steps: number | null;
  sleepMinutes: number | null;
}

/** The ways to tie a watch to the patient. Each is null when ROOK didn't offer it. */
export interface WatchConnection {
  appLink: string | null;
  /** A `data:` image of the same link, for a screen the phone can scan. */
  qrCode: string | null;
  garminUrl: string | null;
}

export interface FamilyMember {
  name: string;
  relationship: string;
  email: string;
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
  dateOfBirth: string;
  gender: string;
  city: string;
  email: string;
  /** HH:MM, 24 hour. */
  reminderTime: string;
  careTeam: string;
  clinicEmail: string;
  setupCompleted: boolean;
  consentedOn: string | null;
  family: FamilyMember | null;
  health: HealthAnswers | null;
  medicines: Medicine[];
  watch: Watch;
  /** An SpO2 entered below this is urgent for this patient. */
  criticalSpo2: number;
  /** Breathing answers that are red flags, from the thresholds in force. */
  redFlags: string[];
  /** The choices the clinic offers on the patient forms. */
  options: PatientOptions;
}

export interface PatientOptions {
  reminderTimes: LookupOption[];
  genders: LookupOption[];
  breathlessness: LookupOption[];
  conditions: LookupOption[];
  oxygen: LookupOption[];
  smoking: LookupOption[];
  breathing: LookupOption[];
}

export type ReadingStatus = "within" | "outside" | "unknown";

export interface PatientHome extends Snapshot {
  firstName: string;
  greeting: string;
  today: string;
  checkedInToday: boolean;
  checkinDays: number;
  /** Null when there is no watch data for the week. */
  nightsWorn: number | null;
  readings: ReadingStatus;
  clinicEmail: string;
  watch: Watch;
}

export type DayStatus = "same" | "worse" | "missed";

export interface CheckinDay {
  date: string;
  day: number;
  status: DayStatus;
}

export interface PatientTrend {
  label: string;
  value: string;
  /** The stored usual range in words. Empty without a reading. */
  usual: string;
  /** Null without a reading. */
  chart: Pick<Trend, "points" | "band" | "description"> | null;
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
