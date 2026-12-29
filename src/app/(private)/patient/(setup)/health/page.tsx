import Health from "@/components/patient/health";
import { PATIENT } from "@/utils/mock-data/patient";

const HealthPage = () => <Health medicines={PATIENT.medicines} />;

export default HealthPage;
