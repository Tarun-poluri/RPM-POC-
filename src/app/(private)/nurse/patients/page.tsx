import Patients from "@/components/staff/patients";
import { NURSE_PATH } from "@/utils/constant";
import { PATIENT_ROWS } from "@/utils/mock-data/staff";

const NursePatientsPage = () => (
  <Patients rows={PATIENT_ROWS} alertHref={NURSE_PATH.ALERT} addPatientHref={NURSE_PATH.ADD_PATIENT} />
);

export default NursePatientsPage;
