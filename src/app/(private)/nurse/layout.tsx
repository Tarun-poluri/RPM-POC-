import StaffShell from "@/components/hoc/staff-shell";
import { NURSE_PATH } from "@/utils/constant";
import { NURSE } from "@/utils/mock-data/staff";

const NAV = [
  { label: "Today", href: NURSE_PATH.HOME },
  { label: "Patients", href: NURSE_PATH.PATIENTS },
  { label: "Add patient", href: NURSE_PATH.ADD_PATIENT },
];

const NurseLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => (
  <StaffShell nav={NAV} user={NURSE} live>
    {children}
  </StaffShell>
);

export default NurseLayout;
