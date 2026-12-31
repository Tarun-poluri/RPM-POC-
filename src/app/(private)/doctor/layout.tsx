import StaffShell from "@/components/hoc/staff-shell";
import { DOCTOR_PATH } from "@/utils/constant";
import { getStaffUser } from "@/utils/staff-user";
import type { ChildrenProps } from "@/types/components/common-type";

const NAV = [
  { label: "Today", href: DOCTOR_PATH.HOME },
  { label: "Patients", href: DOCTOR_PATH.PATIENTS },
  { label: "Add patient", href: DOCTOR_PATH.ADD_PATIENT },
];

export default async function DoctorLayout({ children }: ChildrenProps) {
  const user = await getStaffUser();
  return (
    <StaffShell nav={NAV} user={user} live>
      {children}
    </StaffShell>
  );
}
