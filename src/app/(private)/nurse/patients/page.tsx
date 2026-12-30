import Patients from "@/components/staff/patients";
import type { PatientList } from "@/types/staff-patient-type";
import { NURSE_PATH, STAFF_PATIENT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function NursePatientsPage() {
  const list = await staffData<PatientList>(STAFF_PATIENT_API.LIST);
  return <Patients list={list} basePath={NURSE_PATH.PATIENTS} addPatientHref={NURSE_PATH.ADD_PATIENT} />;
}
