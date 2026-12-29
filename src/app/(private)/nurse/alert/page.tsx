import NurseAlert from "@/components/nurse/alert";
import { NURSE_ALERT_TRENDS, RESOLVE_OUTCOMES, URGENT_ALERT } from "@/utils/mock-data/staff";

const NurseAlertPage = () => (
  <NurseAlert alert={URGENT_ALERT} trends={NURSE_ALERT_TRENDS} outcomes={RESOLVE_OUTCOMES} />
);

export default NurseAlertPage;
