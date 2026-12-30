import Today from "@/components/staff/today";
import type { TodayData } from "@/types/today-type";
import { NURSE_PATH, STAFF_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function NurseTodayPage() {
  const today = await staffData<TodayData>(STAFF_API.TODAY);
  return <Today initialData={today} basePath={NURSE_PATH.PATIENTS} />;
}
