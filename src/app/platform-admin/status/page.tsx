import Status from "@/components/platform-admin/status";
import { FAILED_MESSAGES, SERVICES } from "@/utils/mock-data/admin";

const StatusPage = () => <Status services={SERVICES} failures={FAILED_MESSAGES} />;

export default StatusPage;
