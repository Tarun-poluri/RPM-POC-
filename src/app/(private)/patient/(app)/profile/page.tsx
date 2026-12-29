import Profile from "@/components/patient/profile";
import { PATIENT, REMINDER_TIMES } from "@/utils/mock-data/patient";

const ProfilePage = () => <Profile patient={PATIENT} reminderTimes={REMINDER_TIMES} />;

export default ProfilePage;
