import NurseToday from "@/components/nurse/today";
import { NURSE_QUEUE } from "@/utils/mock-data/staff";

const NurseTodayPage = () => <NurseToday queue={NURSE_QUEUE} />;

export default NurseTodayPage;
