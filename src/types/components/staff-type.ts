import type { QueueItem } from "@/utils/mock-data/staff";
import type { NewPatientOptions, PatientBaseline, PatientDetail, PatientList, PatientSetup } from "@/types/staff-patient-type";
import type { Tone } from "@/types/ui-type";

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
}

export interface LinkStatusProps {
  isLinked: boolean;
}

export interface BaselineStatusProps {
  /** Days with watch data in the last 14. */
  validDays: number;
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

export interface QueueRowProps {
  item: QueueItem;
}

export interface ResolveFieldsProps {
  outcomes: string[];
  selected: string;
  note: string;
}

export type TimelineEvent = {
  time: string;
  text: string;
  tone: "urgent" | "review" | "ok";
};

export interface TimelineProps {
  events: TimelineEvent[];
}

/** A staff page under `patients/[id]`. */
export interface PatientPageProps {
  params: Promise<{ id: string }>;
}
