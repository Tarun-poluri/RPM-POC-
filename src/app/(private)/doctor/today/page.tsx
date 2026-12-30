import Today from "@/components/staff/today";
import type { TodayData } from "@/types/today-type";
import { DOCTOR_PATH, STAFF_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function DoctorTodayPage() {
  const today = await staffData<TodayData>(STAFF_API.TODAY);
  return <Today initialData={today} basePath={DOCTOR_PATH.PATIENTS} />;
}
