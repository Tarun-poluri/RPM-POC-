import "server-only";
import { AppError } from "@/server/errors/app-error";
import { parseEmail } from "@/server/patient/auth-validation";
import { unwrap } from "@/server/patient/context";
import { createStaffAccount } from "@/server/staff/account-service";
import { writeAudit } from "@/server/staff/audit";
import { requireClinicAdmin } from "@/server/staff/context";
import { createAdminClient } from "@/server/supabase-admin";
import type { createClient } from "@/server/supabase";
import type { TeamData, TeamMember } from "@/types/team-type";
import { STAFF_ROLE_LABELS, TEAM_ROLES } from "@/utils/constant";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Every staff member and care team, as the clinic admin's session may read them. */
async function readTeam(supabase: Awaited<ReturnType<typeof createClient>>): Promise<TeamData> {
  const [staff, teams] = await Promise.all([
    supabase.from("rpm_staff").select("id, full_name, email, role, status, care_team_id").order("full_name"),
    supabase.from("rpm_care_teams").select("id, name, clinic_email").order("name"),
  ]);
  const rows = unwrap(staff)!;
  const careTeams = unwrap(teams)!;
  const count = (teamId: string, role: string) =>
    rows.filter((row) => row.care_team_id === teamId && row.role === role && row.status === "active").length;

  return {
    members: rows.map((row) => ({
      id: row.id,
      name: row.full_name,
      email: row.email,
      role: row.role,
      roleLabel: STAFF_ROLE_LABELS[row.role as keyof typeof STAFF_ROLE_LABELS],
      careTeam: careTeams.find((team) => team.id === row.care_team_id)?.name ?? "All",
      status: row.status as TeamMember["status"],
    })),
    careTeams: careTeams.map(({ id, name, clinic_email: clinicEmail }) => ({
      id,
      name,
      clinicEmail: clinicEmail ?? "",
      nurses: count(id, "nurse"),
      doctors: count(id, "doctor"),
    })),
    fetchedAt: Date.now(),
  };
}

export async function getTeam(): Promise<TeamData> {
  const { supabase } = await requireClinicAdmin();
  return readTeam(supabase);
}

/** A nurse or doctor account. Never an admin, whatever is sent. */
export async function addMember(body: Record<string, unknown>): Promise<TeamData> {
  const { supabase } = await requireClinicAdmin();
  const role = TEAM_ROLES.find((allowed) => allowed === body.role);
  if (!role) {
    throw new AppError(400, "Role must be nurse or doctor");
  }
  const careTeamId = typeof body.careTeamId === "string" && UUID.test(body.careTeamId) ? body.careTeamId : null;
  const team = careTeamId
    ? unwrap(await supabase.from("rpm_care_teams").select("id").eq("id", careTeamId).maybeSingle())
    : null;
  if (!team) {
    throw new AppError(400, "Care team is required");
  }
  const { id } = await createStaffAccount(body, role, team.id);
  await writeAudit(supabase, `Created ${role} account (staff ${id})`);
  return readTeam(supabase);
}

/** The email a care team's patients write to. The database checks the admin again and records it. */
export async function setClinicEmail(id: string, value: unknown): Promise<TeamData> {
  const { supabase } = await requireClinicAdmin();
  if (!UUID.test(id)) {
    throw new AppError(404, "Care team not found.");
  }
  unwrap(await supabase.rpc("rpm_set_clinic_email", { p_team_id: id, p_email: parseEmail(value) }));
  return readTeam(supabase);
}

/**
 * Ends a nurse's or doctor's access, keeping their record (BR-86). The database and the route
 * guard both read the status on every request, so it takes effect at once.
 */
export async function deactivateMember(id: string): Promise<TeamData> {
  const { supabase, member } = await requireClinicAdmin();
  if (!UUID.test(id)) {
    throw new AppError(404, "Staff member not found.");
  }
  if (id === member.id) {
    throw new AppError(403, "You can't deactivate your own account.");
  }
  const target = unwrap(await supabase.from("rpm_staff").select("role, status").eq("id", id).maybeSingle());
  if (!target) {
    throw new AppError(404, "Staff member not found.");
  }
  if (!TEAM_ROLES.some((role) => role === target.role)) {
    throw new AppError(403, "Only nurse and doctor accounts can be deactivated here.");
  }
  if (target.status === "deactivated") {
    throw new AppError(409, "This account is already deactivated.");
  }
  const { error } = await createAdminClient()
    .from("rpm_staff")
    .update({ status: "deactivated" })
    .eq("id", id)
    .in("role", [...TEAM_ROLES]);
  if (error) {
    throw new Error("The account could not be deactivated.");
  }
  await writeAudit(supabase, `Deactivated ${target.role} account (staff ${id})`);
  return readTeam(supabase);
}
