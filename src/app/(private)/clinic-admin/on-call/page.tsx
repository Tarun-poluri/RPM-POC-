import OnCall from "@/components/clinic-admin/on-call";
import { HOLIDAYS, ON_CALL_DOCTORS, SHIFTS } from "@/utils/mock-data/admin";

export default function OnCallPage() {
  return <OnCall shifts={SHIFTS} doctors={ON_CALL_DOCTORS} holidays={HOLIDAYS} />;
}
