import Details from "@/components/patient/details";
import { PATIENT, REMINDER_TIMES } from "@/utils/mock-data/patient";

const DetailsPage = () => <Details patient={PATIENT} reminderTimes={REMINDER_TIMES} />;

export default DetailsPage;
