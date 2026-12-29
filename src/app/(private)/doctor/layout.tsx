import StaffShell from "@/components/hoc/staff-shell";
import { DOCTOR_PATH } from "@/utils/constant";
import { DOCTOR } from "@/utils/mock-data/staff";

const NAV = [
  { label: "Today", href: DOCTOR_PATH.HOME },
  { label: "Patients", href: DOCTOR_PATH.PATIENTS },
  { label: "Add patient", href: DOCTOR_PATH.ADD_PATIENT },
];

const DoctorLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => (
  <StaffShell nav={NAV} user={DOCTOR} live>
    {children}
  </StaffShell>
);

export default DoctorLayout;
