import type { PatientProfile, CheckinInput, PatientHome, PatientProgress, CheckinSummary, CheckinDay, Watch } from "@/types/patient-type";

export interface CallNowProps {
  initialData: PatientProfile;
}

export type Answers = Partial<Pick<CheckinInput, "phlegmChanged" | "inhalerMore" | "fever">>;

export interface CheckInProps {
  initialData: PatientProfile;
}

export interface ConsentProps {
  initialData: PatientProfile;
  /** Shows the notice to read again, without asking for consent. */
  readOnly?: boolean;
}

export interface DetailsProps {
  initialData: PatientProfile;
}

export interface HealthProps {
  initialData: PatientProfile;
}

export interface HomeProps {
  initialData: PatientHome;
}

export interface ProfileProps {
  initialData: PatientProfile;
}

export interface ProgressProps {
  initialData: PatientProgress;
}

export interface SavedProps {
  initialData: CheckinSummary;
}

export interface CheckinCalendarProps {
  days: CheckinDay[];
}

export interface FieldGroupProps {
  legend: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Layout of the options. Defaults to a single column. */
  itemsClassName?: string;
}

export interface PatientPageProps {
  children: React.ReactNode;
  /** Keeps the content in one readable column. */
  narrow?: boolean;
  title?: string;
  subtitle?: React.ReactNode;
  /** Small print under the content. */
  footnote?: string;
  className?: string;
}

export interface ProfileRowProps {
  href: string;
  title: string;
  detail: string;
}

export interface StepActionsProps {
  nextHref: string;
  nextLabel: string;
  backHref?: string;
  backLabel?: string;
}

export interface StepProgressProps {
  step: number;
  total: number;
  label: string;
}

export interface WatchCardProps {
  watch: Watch;
  /** When `watch` was read, so a later save in the store wins. */
  fetchedAt: number;
}

export interface WatchProps {
  initialData: PatientProfile;
  /** False when opened after sign-up, from Home, Check-in or Profile. */
  isSetup?: boolean;
}
