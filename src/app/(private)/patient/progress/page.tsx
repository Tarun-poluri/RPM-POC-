import Progress from "@/components/patient/progress";
import { get } from "@/store/server-api-action/server-apis";
import type { PatientProgress } from "@/types/patient-type";
import { PATIENT_DATA_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

export default async function PatientProgressPage() {
  const res = await get<PatientProgress>(PATIENT_DATA_API.PROGRESS);
  return <Progress initialData={serverData(res)} />;
}
