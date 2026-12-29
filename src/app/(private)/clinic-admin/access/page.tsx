import Access from "@/components/clinic-admin/access";
import { AUDIT_LOG } from "@/utils/mock-data/admin";

const AccessPage = () => <Access entries={AUDIT_LOG} />;

export default AccessPage;
