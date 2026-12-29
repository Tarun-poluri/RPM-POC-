import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import { get } from "@/store/server-api-action/server-apis";
import type { PatientProfile } from "@/types/patient-type";
import { PATIENT_DATA_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";
import type { ChildrenProps } from "@/types/components/common-type";

export default async function SetupLayout({ children }: ChildrenProps) {
  const profile = serverData(await get<PatientProfile>(PATIENT_DATA_API.PROFILE));
  return (
    <div className="flex min-h-screen flex-col">
      <Header product="check-in">
        <span className="text-[15px] text-muted">Signed in · {profile.phone}</span>
      </Header>
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
