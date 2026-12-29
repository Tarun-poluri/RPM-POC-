import StaffShell from "@/components/hoc/staff-shell";
import { DOCTOR_PATH } from "@/utils/constant";
import { DOCTOR } from "@/utils/mock-data/staff";
import type { ChildrenProps } from "@/types/components/common-type";

const NAV = [
  { label: "Today", href: DOCTOR_PATH.HOME },
  { label: "Patients", href: DOCTOR_PATH.PATIENTS },
  { label: "Add patient", href: DOCTOR_PATH.ADD_PATIENT },
];

export default function DoctorLayout({ children }: ChildrenProps) {
  return (
    <StaffShell nav={NAV} user={DOCTOR} live>
      {children}
    </StaffShell>
  );
}
