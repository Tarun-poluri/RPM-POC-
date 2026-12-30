import StaffShell from "@/components/hoc/staff-shell";
import { PLATFORM_ADMIN_PATH } from "@/utils/constant";
import { getStaffUser } from "@/utils/staff-user";
import type { ChildrenProps } from "@/types/components/common-type";

const NAV = [
  { label: "Status", href: PLATFORM_ADMIN_PATH.HOME },
  { label: "Scenario tests", href: PLATFORM_ADMIN_PATH.TESTS },
];

export default async function PlatformAdminLayout({ children }: ChildrenProps) {
  const user = await getStaffUser();
  return (
    <StaffShell nav={NAV} user={user} badge="Platform" live>
      {children}
    </StaffShell>
  );
}
