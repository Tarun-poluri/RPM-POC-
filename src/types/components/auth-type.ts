import type { PatientAuthMode } from "@/types/api-type";
import type { StaffFactor } from "@/types/staff-type";

export interface PhoneCodeScreenProps {
  mode: PatientAuthMode;
  title: string;
  intro: string;
  submitLabel: string;
  /** Message under the form. */
  notice: string;
  /** Link to the other patient entry screen. */
  alternate: React.ReactNode;
}

export type StaffCodeProps = StaffFactor;
