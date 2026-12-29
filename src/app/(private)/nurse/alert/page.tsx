import NurseAlert from "@/components/nurse/alert";
import { NURSE_ALERT_TRENDS, RESOLVE_OUTCOMES, URGENT_ALERT } from "@/utils/mock-data/staff";

export default function NurseAlertPage() {
  return (
    <NurseAlert alert={URGENT_ALERT} trends={NURSE_ALERT_TRENDS} outcomes={RESOLVE_OUTCOMES} />
  );
}
