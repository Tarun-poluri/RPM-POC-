import Status from "@/components/platform-admin/status";
import type { SystemStatus } from "@/types/system-type";
import { PLATFORM_ADMIN_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function StatusPage() {
  return <Status initialData={await staffData<SystemStatus>(PLATFORM_ADMIN_API.STATUS)} />;
}
