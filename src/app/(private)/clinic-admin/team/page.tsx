import Team from "@/components/clinic-admin/team";
import type { TeamData } from "@/types/team-type";
import { TEAM_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function TeamPage() {
  return <Team initialData={await staffData<TeamData>(TEAM_API.LIST)} />;
}
