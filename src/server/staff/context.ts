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

/** An admin of this kind who is signed in and not idle. */
async function requireAdmin(role: "clinic_admin" | "platform_admin") {
  const staff = await requireStaff();
  if (staff.member.role !== role) {
    throw new AppError(403, ERROR_MESSAGE.FORBIDDEN);
  }
  if (unwrap(await staff.supabase.rpc("rpm_staff_session", { p_touch: false })) !== "ok") {
    throw new AppError(403, ERROR_MESSAGE.FORBIDDEN);
  }
  return staff;
}

/** Checked here as well as in the route guard, because what follows uses the service-role key. */
export const requireClinicAdmin = () => requireAdmin("clinic_admin");

export const requirePlatformAdmin = () => requireAdmin("platform_admin");

/** Only a doctor changes a patient's limits or enters a starting baseline (BR-29, BR-66). */
export async function requireDoctor() {
  const staff = await requireClinician();
  if (staff.member.role !== "doctor") {
    throw new AppError(403, ERROR_MESSAGE.FORBIDDEN);
  }
  return staff;
}

/** A nurse or doctor with a care team: the only staff who see patients (BR-81, BR-83). */
export async function requireClinician() {
  const staff = await requireStaff();
  const { role, care_team_id: careTeamId } = staff.member;
  if ((role !== "nurse" && role !== "doctor") || !careTeamId) {
    throw new AppError(403, ERROR_MESSAGE.FORBIDDEN);
  }
  return { ...staff, careTeamId: careTeamId as string };
}
