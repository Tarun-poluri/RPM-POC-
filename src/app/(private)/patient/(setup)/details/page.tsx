import Details from "@/components/patient/details";
import { get } from "@/store/server-api-action/server-apis";
import type { PatientProfile } from "@/types/patient-type";
import { PATIENT_DATA_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

export default async function PatientDetailsPage() {
  const res = await get<PatientProfile>(PATIENT_DATA_API.PROFILE);
  return <Details initialData={serverData(res)} />;
}
