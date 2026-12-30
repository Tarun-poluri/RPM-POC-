import Tests from "@/components/platform-admin/tests";
import type { ScenarioData } from "@/types/system-type";
import { PLATFORM_ADMIN_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function TestsPage() {
  return <Tests data={await staffData<ScenarioData>(PLATFORM_ADMIN_API.TESTS)} />;
}
