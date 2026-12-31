import OnCall from "@/components/clinic-admin/on-call";
import type { OnCallData } from "@/types/on-call-type";
import { ON_CALL_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function OnCallPage() {
  return <OnCall initialData={await staffData<OnCallData>(ON_CALL_API.DATA)} />;
}
