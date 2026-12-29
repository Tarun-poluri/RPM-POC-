import StaffShell from "@/components/hoc/staff-shell";
import { PLATFORM_ADMIN_PATH } from "@/utils/constant";
import { PLATFORM_ADMIN } from "@/utils/mock-data/admin";
import type { ChildrenProps } from "@/types/components/common-type";

const NAV = [
  { label: "Status", href: PLATFORM_ADMIN_PATH.HOME },
  { label: "Scenario tests", href: PLATFORM_ADMIN_PATH.TESTS },
];

export default function PlatformAdminLayout({ children }: ChildrenProps) {
  return (
    <StaffShell nav={NAV} user={PLATFORM_ADMIN} badge="Platform" live>
      {children}
    </StaffShell>
  );
}
