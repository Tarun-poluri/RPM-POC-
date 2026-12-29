import CheckIn from "@/components/patient/check-in";
import { get } from "@/store/server-api-action/server-apis";
import type { PatientProfile } from "@/types/patient-type";
import { PATIENT_DATA_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

export default async function PatientCheckInPage() {
  const res = await get<PatientProfile>(PATIENT_DATA_API.PROFILE);
  return <CheckIn initialData={serverData(res)} />;
}
