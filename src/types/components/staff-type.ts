import type { AlertColleague, AlertDetail } from "@/types/staff-alert-type";
import type { TodayData, TodayMetrics } from "@/types/today-type";
import type { BaselineMeasure, NewPatientOptions, PatientBaseline, PatientDetail, PatientList, PatientSetup } from "@/types/staff-patient-type";
import type { Tone } from "@/types/ui-type";
import type { LookupOption } from "@/types/clinic-type";

export interface AddPatientProps {
  options: NewPatientOptions;
  /** The role's patient list, e.g. "/nurse/patients". */
  basePath: string;
}

export interface PatientsProps {
  list: PatientList;
  basePath: string;
  addPatientHref: string;
}

export interface PatientSetupProps {
  initialData: PatientSetup;
  basePath: string;
}

export interface PatientDetailProps {
  patient: PatientDetail;
  basePath: string;
  /** Only a doctor is given this. */
  limitsHref?: string;
}

export interface LinkStatusProps {
  isLinked: boolean;
}

export interface BaselineStatusProps {
  /** Days with watch data in the baseline window. */
  validDays: number;
  windowDays: number;
  isActive: boolean;
}

export interface BaselineSectionProps {
  initialData: PatientBaseline;
}

export interface BaselineExclusionFormProps {
  patientId: string;
  /** YYYY-MM-DD. */
  today: string;
}

export interface AlertLayoutProps {
  backHref: string;
  backLabel: string;
  tone: Tone;
  severity: string;
  name: string;
  meta: string;
  /** Left column: why the alert fired and its context. */
  children: React.ReactNode;
  /** Right column: status and actions. */
  aside: React.ReactNode;
  footnote: string;
}

export type QueueItem = {
  name: string;
  meta: string;
  reason: string;
  /** Secondary line under the reason. */
  detail?: string;
  status?: React.ReactNode;
  chip?: { tone: Tone; label: string };
  action: { label: string; href: string; variant?: "primary" | "ghost" | "danger" };
};

export interface QueueRowProps {
  item: QueueItem;
}

export interface TodayProps {
  initialData: TodayData;
  /** The role's patient list, e.g. "/nurse/patients". */
  basePath: string;
}

export interface TodayMetricsProps {
  metrics: TodayMetrics;
}

export interface AlertDetailProps {
  initialData: AlertDetail;
  /** The role's patient list, e.g. "/nurse/patients". */
  basePath: string;
}

export interface ResolveFormProps {
  alertId: string;
  outcomes: LookupOption[];
}

export interface HandoverFormProps {
  alertId: string;
  colleagues: AlertColleague[];
}

export interface MeasureGridProps {
  measures: BaselineMeasure[];
}

export type TimelineEvent = {
  id: string;
  time: string;
  text: string;
  tone: "urgent" | "review" | "ok";
};

export interface TimelineProps {
  events: TimelineEvent[];
}

/** A staff page for one patient or one alert. */
export interface PatientPageProps {
  params: Promise<{ id: string }>;
}

export interface PatientEmailFormProps {
  patientId: string;
  /** Empty when none has been entered. */
  email: string;
}
