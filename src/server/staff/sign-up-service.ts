import "server-only";
import { AppError } from "@/server/errors/app-error";
import { createStaffAccount } from "@/server/staff/account-service";
import { createAdminClient } from "@/server/supabase-admin";
import { ADMIN_SIGNUP_ROLES, STAFF_ROLE_LABELS } from "@/utils/constant";

/**
 * A clinic or platform admin account. Never a nurse or doctor, whatever is sent. Open to anyone who reaches
 * it: protect it again before real patients or any public access.
 */
export async function signUpAdmin(body: Record<string, unknown>): Promise<void> {
  const role = ADMIN_SIGNUP_ROLES.find((allowed) => allowed === body.role);
  if (!role) {
    throw new AppError(400, "Role must be clinic admin or platform admin");
  }
  const { id, name } = await createStaffAccount(body, role, null);
  // There is no session to write through, so the record is added directly.
  const { error } = await createAdminClient()
    .from("rpm_audit_log")
    .insert({
      staff_id: id,
      staff_name: name,
      staff_role: role,
      action: `Created own ${STAFF_ROLE_LABELS[role].toLowerCase()} account`,
    });
  if (error) {
    throw new Error("The audit record could not be saved.");
  }
}
