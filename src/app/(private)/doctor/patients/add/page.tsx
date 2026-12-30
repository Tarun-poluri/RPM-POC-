import AddPatient from "@/components/staff/add-patient";
import type { NewPatientOptions } from "@/types/staff-patient-type";
import { DOCTOR_PATH, STAFF_PATIENT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function DoctorAddPatientPage() {
  const options = await staffData<NewPatientOptions>(STAFF_PATIENT_API.OPTIONS);
  return <AddPatient options={options} basePath={DOCTOR_PATH.PATIENTS} />;
}
