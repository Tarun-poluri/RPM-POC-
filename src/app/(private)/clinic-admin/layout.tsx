import StaffShell from "@/components/hoc/staff-shell";
import { CLINIC_ADMIN_PATH } from "@/utils/constant";
import { CLINIC_ADMIN } from "@/utils/mock-data/admin";
import type { ChildrenProps } from "@/types/components/common-type";

const NAV = [
  { label: "Team", href: CLINIC_ADMIN_PATH.HOME },
  { label: "On-call", href: CLINIC_ADMIN_PATH.ON_CALL },
  { label: "Access and audit", href: CLINIC_ADMIN_PATH.ACCESS },
];

export default function ClinicAdminLayout({ children }: ChildrenProps) {
  return (
    <StaffShell nav={NAV} user={CLINIC_ADMIN} badge="Admin">
      {children}
    </StaffShell>
  );
}
