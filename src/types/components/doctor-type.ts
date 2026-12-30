import type { PatientLimits, StartingBaseline } from "@/types/staff-patient-type";

export interface LimitsProps {
  initialData: PatientLimits;
}

export interface StartingBaselineFormProps {
  patientId: string;
  starting: StartingBaseline[];
}
