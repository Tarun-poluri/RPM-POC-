import StaffShell from "@/components/hoc/staff-shell";
import { DOCTOR_PATH, STAFF_API } from "@/utils/constant";
import { staffData } from "@/utils/staff-data";
import { getStaffUser } from "@/utils/staff-user";
import type { ChildrenProps } from "@/types/components/common-type";
import type { NotificationData } from "@/types/notification-type";

const NAV = [
  { label: "Today", href: DOCTOR_PATH.HOME },
  { label: "Patients", href: DOCTOR_PATH.PATIENTS },
  { label: "Add patient", href: DOCTOR_PATH.ADD_PATIENT },
];

export default async function DoctorLayout({ children }: ChildrenProps) {
  const [user, notifications] = await Promise.all([
    getStaffUser(),
    staffData<NotificationData>(STAFF_API.NOTIFICATIONS),
  ]);
  return (
    <StaffShell nav={NAV} user={user} notifications={notifications} live>
      {children}
    </StaffShell>
  );
}
