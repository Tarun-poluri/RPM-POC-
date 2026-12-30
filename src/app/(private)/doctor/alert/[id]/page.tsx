import AlertDetail from "@/components/staff/alert-detail";
import type { PatientPageProps } from "@/types/components/staff-type";
import type { AlertDetail as Alert } from "@/types/staff-alert-type";
import { DOCTOR_PATH, STAFF_ALERT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function DoctorAlertPage({ params }: PatientPageProps) {
  const { id } = await params;
  const alert = await staffData<Alert>(STAFF_ALERT_API.detail(encodeURIComponent(id)));
  return <AlertDetail initialData={alert} basePath={DOCTOR_PATH.PATIENTS} />;
}
