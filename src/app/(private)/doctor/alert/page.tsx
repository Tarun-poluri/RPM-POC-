import DoctorAlert from "@/components/doctor/alert";
import { RESOLVE_OUTCOMES } from "@/utils/mock-data/staff";

export default function DoctorAlertPage() {
  return <DoctorAlert outcomes={RESOLVE_OUTCOMES} />;
}
