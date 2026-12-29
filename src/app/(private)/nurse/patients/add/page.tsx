import AddPatient from "@/components/staff/add-patient";
import { NURSE_CHECKLIST, PHONE_CHECKLIST } from "@/utils/mock-data/staff";

export default function NurseAddPatientPage() {
  return (
    <AddPatient phoneChecklist={PHONE_CHECKLIST} nurseChecklist={NURSE_CHECKLIST} />
  );
}
