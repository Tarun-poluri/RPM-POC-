import Access from "@/components/clinic-admin/access";
import type { AuditData } from "@/types/audit-type";
import { AUDIT_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";

export default async function AccessPage() {
  return <Access initialData={await staffData<AuditData>(AUDIT_API.LIST)} />;
}
