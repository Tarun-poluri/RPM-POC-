import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { db } from "./index";
import { careTeams, staff, staffRole } from "./schema";

config({ path: ".env.local", quiet: true });

type Role = (typeof staffRole.enumValues)[number];
type TeamKey = "A" | "B" | null;

/** The demo patients' team, and a second one that must never see them. */
const TEAMS = {
  A: { name: "Pulmonary A (demo)", clinicName: "Demo Clinic", clinicPhone: "[CLINIC NUMBER]", isDemo: true },
  B: { name: "Pulmonary B (demo)", clinicName: "Demo Clinic", clinicPhone: "[CLINIC NUMBER]", isDemo: true },
};

const member = (login: string, role: Role, team: TeamKey, fullName: string) => ({
  email: `${login}@clinic.example`,
  role,
  team,
  fullName,
});

/**
 * Invented staff. The first five are for people to sign in with. The `e2e-` ones belong to the
 * tests, which reset their authenticators, so the demo accounts are never touched.
 */
const STAFF = [
  member("nurse", "nurse", "A", "Priya Nair"),
  member("doctor", "doctor", "A", "Dr Arjun Rao"),
  member("clinic-admin", "clinic_admin", null, "Sunita Kulkarni"),
  member("platform-admin", "platform_admin", null, "Rahul S"),
  member("nurse-b", "nurse", "B", "Deepa Shetty"),
  member("doctor-b", "doctor", "B", "Dr Kavya Menon"),
  member("e2e-nurse", "nurse", "A", "Test Nurse"),
  member("e2e-doctor", "doctor", "A", "Test Doctor"),
  member("e2e-clinic-admin", "clinic_admin", null, "Test Clinic Admin"),
  member("e2e-platform-admin", "platform_admin", null, "Test Platform Admin"),
  member("e2e-nurse-b", "nurse", "B", "Test Nurse B"),
  member("e2e-form", "nurse", "A", "Test Form Nurse"),
  member("e2e-setup", "nurse", "A", "Test Setup Nurse"),
  member("e2e-code", "nurse", "A", "Test Code Nurse"),
  member("e2e-leaver", "nurse", "A", "Test Leaver"),
  member("e2e-idle", "nurse", "A", "Test Idle Nurse"),
  member("e2e-stale", "nurse", "A", "Test Stale Nurse"),
];
/** A login with a staff role but no staff record, which must be refused. */
const WITHOUT_RECORD = { email: "e2e-no-record@clinic.example", role: "nurse" };

/** Safe to run again: it resets passwords, roles and status, and keeps authenticators. */
export async function seedStaff() {
  const password = process.env.SEED_USER_PASSWORD;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!password || !serviceKey) {
    throw new Error("Set SEED_USER_PASSWORD and SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }
  const { auth } = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { persistSession: false },
  });
  const { data, error } = await auth.admin.listUsers({ perPage: 200 });
  if (error) {
    throw error;
  }

  const teamIds = {} as Record<"A" | "B", string>;
  for (const [key, team] of Object.entries(TEAMS)) {
    const [row] = await db
      .insert(careTeams)
      .values(team)
      .onConflictDoUpdate({ target: careTeams.name, set: team })
      .returning({ id: careTeams.id });
    teamIds[key as "A" | "B"] = row.id;
  }

  const saveLogin = async (email: string, role: string) => {
    const attributes = { password, email_confirm: true, app_metadata: { role } };
    const found = data.users.find((user) => user.email === email);
    const result = found
      ? await auth.admin.updateUserById(found.id, attributes)
      : await auth.admin.createUser({ email, ...attributes });
    if (result.error) {
      throw result.error;
    }
    return result.data.user.id;
  };

  for (const { email, role, team, fullName } of STAFF) {
    const record = {
      authUserId: await saveLogin(email, role),
      email,
      role,
      fullName,
      careTeamId: team && teamIds[team],
      status: "active" as const,
    };
    await db.insert(staff).values(record).onConflictDoUpdate({ target: staff.email, set: record });
  }
  await saveLogin(WITHOUT_RECORD.email, WITHOUT_RECORD.role);
  console.log(`Seeded ${STAFF.length} demo and test staff accounts.`);
}
