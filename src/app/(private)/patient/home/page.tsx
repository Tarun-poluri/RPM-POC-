import Home from "@/components/patient/home";
import { get } from "@/store/server-api-action/server-apis";
import type { PatientHome } from "@/types/patient-type";
import { PATIENT_DATA_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

export default async function PatientHomePage() {
  const res = await get<PatientHome>(PATIENT_DATA_API.HOME);
  return <Home initialData={serverData(res)} />;
}
