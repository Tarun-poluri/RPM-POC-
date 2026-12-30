import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { AppError } from "@/server/errors/app-error";
import { createStaffAccount } from "@/server/staff/account-service";
import { createAdminClient } from "@/server/supabase-admin";
import { ADMIN_SIGNUP_ROLES, SIGNUP_ATTEMPTS, STAFF_ROLE_LABELS } from "@/utils/constant";

/**
 * When wrong setup codes were tried. One count for everyone, as a caller's address can be forged.
 * Held by this server process: a restart clears it.
 */
let failures: number[] = [];

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Lets through only the holder of `ADMIN_SIGNUP_CODE`. Nothing here waits, so tries can't overlap. */
function checkSetupCode(given: unknown) {
  const expected = process.env.ADMIN_SIGNUP_CODE;
  if (!expected) {
    throw new AppError(403, "Sign-up is closed.");
  }
  failures = failures.filter((at) => at > Date.now() - SIGNUP_ATTEMPTS.WINDOW_MS);
  if (failures.length >= SIGNUP_ATTEMPTS.MAX) {
    throw new AppError(429, "Too many wrong setup codes. Please try again in 15 minutes.");
  }
  // Hashes are of equal length, so the comparison takes the same time whatever was typed.
  if (!timingSafeEqual(digest(typeof given === "string" ? given : ""), digest(expected))) {
    failures.push(Date.now());
    throw new AppError(403, "That setup code is wrong.");
  }
}

/** A clinic or platform admin account. Never a nurse or doctor, whatever is sent. */
export async function signUpAdmin(body: Record<string, unknown>): Promise<void> {
  checkSetupCode(body.setupCode);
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
      action: `Created own ${STAFF_ROLE_LABELS[role].toLowerCase()} account with the setup code`,
    });
  if (error) {
    throw new Error("The audit record could not be saved.");
  }
}
