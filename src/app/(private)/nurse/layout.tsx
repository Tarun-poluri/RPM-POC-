import StaffShell from "@/components/hoc/staff-shell";
import { NURSE_PATH } from "@/utils/constant";
import { getStaffUser } from "@/utils/staff-user";
import type { ChildrenProps } from "@/types/components/common-type";

const NAV = [
  { label: "Today", href: NURSE_PATH.HOME },
  { label: "Patients", href: NURSE_PATH.PATIENTS },
  { label: "Add patient", href: NURSE_PATH.ADD_PATIENT },
];

export default async function NurseLayout({ children }: ChildrenProps) {
  const user = await getStaffUser();
  return (
    <StaffShell nav={NAV} user={user} live>
      {children}
    </StaffShell>
  );
}
