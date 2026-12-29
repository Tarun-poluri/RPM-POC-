import Saved from "@/components/patient/saved";
import { get } from "@/store/server-api-action/server-apis";
import type { CheckinSummary } from "@/types/patient-type";
import { PATIENT_DATA_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

export default async function PatientSavedPage() {
  const res = await get<CheckinSummary>(PATIENT_DATA_API.LATEST_CHECKIN);
  return <Saved initialData={serverData(res)} />;
}
