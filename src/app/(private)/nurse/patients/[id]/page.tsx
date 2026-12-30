import PatientDetail from "@/components/staff/patient-detail";
import type { PatientPageProps } from "@/types/components/staff-type";
import type { PatientDetail as Patient } from "@/types/staff-patient-type";
import { NURSE_PATH, STAFF_PATIENT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function NursePatientPage({ params }: PatientPageProps) {
  const { id } = await params;
  const patient = await staffData<Patient>(STAFF_PATIENT_API.detail(encodeURIComponent(id)));
  return <PatientDetail patient={patient} basePath={NURSE_PATH.PATIENTS} />;
}
