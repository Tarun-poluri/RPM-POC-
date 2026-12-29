import NurseToday from "@/components/nurse/today";
import { NURSE_QUEUE } from "@/utils/mock-data/staff";

export default function NurseTodayPage() {
  return <NurseToday queue={NURSE_QUEUE} />;
}
