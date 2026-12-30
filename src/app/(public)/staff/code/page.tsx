import StaffCode from "@/components/auth/staff-code";
import { get } from "@/store/server-api-action/server-apis";
import type { StaffFactor } from "@/types/staff-type";
import { PUBLIC_PATH, STAFF_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

export default async function StaffCodePage() {
  const factor = serverData(await get<StaffFactor>(STAFF_API.FACTOR), PUBLIC_PATH.STAFF_LOGIN);
  return <StaffCode {...factor} />;
}
