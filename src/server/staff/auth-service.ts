import "server-only";
import { AppError } from "@/server/errors/app-error";
import { unwrap } from "@/server/patient/context";
import { writeAudit } from "@/server/staff/audit";
import { requireStaff } from "@/server/staff/context";
import { createClient } from "@/server/supabase";
import { ROLE_ROUTES, roleFromClaims } from "@/utils/roles";

/** Email and password (BR-77's second step was removed). Starts the 30-minute idle clock. */
export async function signInStaff(email: string, password: string): Promise<{ next: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.status === 429) {
    throw new AppError(429, "Too many attempts. Please wait a minute.");
  }
  if (error || !data.user) {
    throw new AppError(401, "Wrong email or password.");
  }

  try {
    const role = roleFromClaims(data.user);
    if (!role || role === "patient") {
      throw new AppError(403, "This account has no staff access. Ask your clinic admin.");
    }
    const staff = await requireStaff();
    // Records the session, without which the database gives no staff data.
    if (unwrap(await staff.supabase.rpc("rpm_staff_session", { p_touch: true })) !== "ok") {
      throw new AppError(403, "We couldn't sign you in. Ask your clinic admin.");
    }
    await writeAudit(staff.supabase, "Signed in");
    return { next: ROLE_ROUTES[role].home };
  } catch (refused) {
    await supabase.auth.signOut({ scope: "local" });
    throw refused;
  }
}
