import Team from "@/components/clinic-admin/team";
import { CARE_TEAMS, MEMBERS } from "@/utils/mock-data/admin";

export default function TeamPage() {
  return <Team members={MEMBERS} teams={CARE_TEAMS} />;
}
