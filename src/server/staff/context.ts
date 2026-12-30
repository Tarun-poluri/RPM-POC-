import "server-only";
import { AppError } from "@/server/errors/app-error";
import { unwrap } from "@/server/patient/context";
import { createClient } from "@/server/supabase";
import { ERROR_MESSAGE } from "@/utils/constant";

/** The signed-in, active staff member and a client that acts as them. */
export async function requireStaff() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    throw new AppError(401, ERROR_MESSAGE.SIGNED_OUT);
  }

  const member = unwrap(
    await supabase
      .from("rpm_staff")
      .select("id, role, full_name, email, status, care_team_id")
      .eq("auth_user_id", data.user.id)
      .maybeSingle(),
  );
  if (!member) {
    throw new AppError(403, "This account has no staff access. Ask your clinic admin.");
  }
  if (member.status !== "active") {
    throw new AppError(403, "This account isn't active. Ask your clinic admin.");
  }
  return { supabase, member };
}
