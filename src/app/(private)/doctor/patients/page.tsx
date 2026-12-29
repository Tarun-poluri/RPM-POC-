import Patients from "@/components/staff/patients";
import { DOCTOR_PATH } from "@/utils/constant";
import { PATIENT_ROWS } from "@/utils/mock-data/staff";

export default function DoctorPatientsPage() {
  return (
    <Patients rows={PATIENT_ROWS} alertHref={DOCTOR_PATH.ALERT} addPatientHref={DOCTOR_PATH.ADD_PATIENT} />
  );
}
