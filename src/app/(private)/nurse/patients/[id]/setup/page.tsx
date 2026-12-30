import PatientSetup from "@/components/staff/patient-setup";
import type { PatientPageProps } from "@/types/components/staff-type";
import type { PatientSetup as Setup } from "@/types/staff-patient-type";
import { NURSE_PATH, STAFF_PATIENT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function NursePatientSetupPage({ params }: PatientPageProps) {
  const { id } = await params;
  const setup = await staffData<Setup>(STAFF_PATIENT_API.setup(encodeURIComponent(id)));
  return <PatientSetup key={id} initialData={setup} basePath={NURSE_PATH.PATIENTS} />;
}
