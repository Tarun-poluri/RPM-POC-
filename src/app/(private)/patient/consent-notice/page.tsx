import Consent from "@/components/patient/consent";
import { get } from "@/store/server-api-action/server-apis";
import type { PatientProfile } from "@/types/patient-type";
import { PATIENT_DATA_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

export default async function PatientConsentNoticePage() {
  const res = await get<PatientProfile>(PATIENT_DATA_API.PROFILE);
  return <Consent initialData={serverData(res)} readOnly />;
}
