import AddPatient from "@/components/staff/add-patient";
import type { NewPatientOptions } from "@/types/staff-patient-type";
import { NURSE_PATH, STAFF_PATIENT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function NurseAddPatientPage() {
  const options = await staffData<NewPatientOptions>(STAFF_PATIENT_API.OPTIONS);
  return <AddPatient options={options} basePath={NURSE_PATH.PATIENTS} />;
}
