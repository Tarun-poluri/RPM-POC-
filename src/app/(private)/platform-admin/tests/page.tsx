import Tests from "@/components/platform-admin/tests";
import { SCENARIOS } from "@/utils/mock-data/admin";

export default function TestsPage() {
  return <Tests scenarios={SCENARIOS} />;
}
