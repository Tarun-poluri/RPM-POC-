import Progress from "@/components/patient/progress";
import { CHECKIN_DAYS, PATIENT_TRENDS } from "@/utils/mock-data/patient";

const ProgressPage = () => <Progress days={CHECKIN_DAYS} trends={PATIENT_TRENDS} />;

export default ProgressPage;
