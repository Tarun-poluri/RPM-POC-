import type { PatientAuthMode } from "@/types/api-type";

export interface PatientAuthScreenProps {
  mode: PatientAuthMode;
  title: string;
  intro: string;
  submitLabel: string;
  /** Message under the form. */
  notice: string;
  /** Link to the other patient entry screen. */
  alternate: React.ReactNode;
}
