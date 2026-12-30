import Limits from "@/components/doctor/limits";
import type { PatientPageProps } from "@/types/components/staff-type";
import type { PatientLimits } from "@/types/staff-patient-type";
import { STAFF_PATIENT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function DoctorLimitsPage({ params }: PatientPageProps) {
  const { id } = await params;
  const limits = await staffData<PatientLimits>(STAFF_PATIENT_API.limits(encodeURIComponent(id)));
  return <Limits key={limits.patientId} initialData={limits} />;
}
