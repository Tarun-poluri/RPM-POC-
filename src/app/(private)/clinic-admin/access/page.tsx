import Access from "@/components/clinic-admin/access";
import { AUDIT_LOG } from "@/utils/mock-data/admin";

export default function AccessPage() {
  return <Access entries={AUDIT_LOG} />;
}
