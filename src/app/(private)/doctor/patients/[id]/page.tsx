import PatientDetail from "@/components/staff/patient-detail";
import type { PatientPageProps } from "@/types/components/staff-type";
import type { PatientDetail as Patient } from "@/types/staff-patient-type";
import { DOCTOR_PATH, STAFF_PATIENT_API, patientLimitsPath } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function DoctorPatientPage({ params }: PatientPageProps) {
  const { id } = await params;
  const patient = await staffData<Patient>(STAFF_PATIENT_API.detail(encodeURIComponent(id)));
  return <PatientDetail patient={patient} basePath={DOCTOR_PATH.PATIENTS} limitsHref={patientLimitsPath(patient.id)} />;
}
