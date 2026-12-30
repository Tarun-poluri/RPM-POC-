import "server-only";
import { requireStaff } from "@/server/staff/context";
import type { StaffUser } from "@/types/staff-type";
import { STAFF_ROLE_LABELS } from "@/utils/constant";

export async function getStaffSession(): Promise<StaffUser> {
  const { member } = await requireStaff();
  return { name: member.full_name, role: STAFF_ROLE_LABELS[member.role as keyof typeof STAFF_ROLE_LABELS] };
}
