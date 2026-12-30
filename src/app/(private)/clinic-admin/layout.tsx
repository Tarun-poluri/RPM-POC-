import StaffShell from "@/components/hoc/staff-shell";
import { CLINIC_ADMIN_PATH } from "@/utils/constant";
import { getStaffUser } from "@/utils/staff-user";
import type { ChildrenProps } from "@/types/components/common-type";

const NAV = [
  { label: "Team", href: CLINIC_ADMIN_PATH.HOME },
  { label: "On-call", href: CLINIC_ADMIN_PATH.ON_CALL },
  { label: "Access and audit", href: CLINIC_ADMIN_PATH.ACCESS },
];

export default async function ClinicAdminLayout({ children }: ChildrenProps) {
  const user = await getStaffUser();
  return (
    <StaffShell nav={NAV} user={user} badge="Admin">
      {children}
    </StaffShell>
  );
}
