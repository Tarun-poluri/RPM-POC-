import Watch from "@/components/patient/watch";
import { PATIENT } from "@/utils/mock-data/patient";

const LinkWatchPage = () => <Watch email={PATIENT.email} isSetup={false} />;

export default LinkWatchPage;
