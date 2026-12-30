import Patients from "@/components/staff/patients";
import type { PatientList } from "@/types/staff-patient-type";
import { DOCTOR_PATH, STAFF_PATIENT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function DoctorPatientsPage() {
  const list = await staffData<PatientList>(STAFF_PATIENT_API.LIST);
  return <Patients list={list} basePath={DOCTOR_PATH.PATIENTS} addPatientHref={DOCTOR_PATH.ADD_PATIENT} />;
}
