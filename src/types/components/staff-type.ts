import type { PatientRow, QueueItem } from "@/utils/mock-data/staff";
import type { Tone } from "@/types/ui-type";

export type ChecklistItem = { label: string; note?: string; done: boolean };

export interface AddPatientProps {
  phoneChecklist: ChecklistItem[];
  nurseChecklist: ChecklistItem[];
}

export interface PatientsProps {
  rows: PatientRow[];
  alertHref: string;
  addPatientHref: string;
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
