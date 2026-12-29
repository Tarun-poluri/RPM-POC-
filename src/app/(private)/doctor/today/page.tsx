import DoctorToday from "@/components/doctor/today";
import { CARE_TEAM_STATS, DOCTOR_NEEDS_YOU, DOCTOR_REVIEWS } from "@/utils/mock-data/staff";

export default function DoctorTodayPage() {
  return <DoctorToday needsYou={DOCTOR_NEEDS_YOU} reviews={DOCTOR_REVIEWS} stats={CARE_TEAM_STATS} />;
}
