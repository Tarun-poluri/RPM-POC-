import Team from "@/components/clinic-admin/team";
import { CARE_TEAMS, MEMBERS } from "@/utils/mock-data/admin";

const TeamPage = () => <Team members={MEMBERS} teams={CARE_TEAMS} />;

export default TeamPage;
