import Profile from "@/components/patient/profile";
import { get } from "@/store/server-api-action/server-apis";
import type { PatientProfile } from "@/types/patient-type";
import { PATIENT_DATA_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

export default async function PatientProfilePage() {
  const res = await get<PatientProfile>(PATIENT_DATA_API.PROFILE);
  return <Profile initialData={serverData(res)} />;
}
