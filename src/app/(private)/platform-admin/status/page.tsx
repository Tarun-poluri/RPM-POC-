import Status from "@/components/platform-admin/status";
import { FAILED_MESSAGES, SERVICES } from "@/utils/mock-data/admin";

export default function StatusPage() {
  return <Status services={SERVICES} failures={FAILED_MESSAGES} />;
}
