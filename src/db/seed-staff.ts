import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

/** Invented staff accounts, one per role. Safe to run again: it resets their password and role. */
const STAFF = [
  { email: "nurse@clinic.example", role: "nurse" },
  { email: "doctor@clinic.example", role: "doctor" },
  { email: "clinic-admin@clinic.example", role: "clinic_admin" },
  { email: "platform-admin@clinic.example", role: "platform_admin" },
];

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
  if (error) throw error;

  for (const { email, role } of STAFF) {
    const attributes = { password, email_confirm: true, app_metadata: { role } };
    const found = data.users.find((user) => user.email === email);
    const result = found
      ? await auth.admin.updateUserById(found.id, attributes)
      : await auth.admin.createUser({ email, ...attributes });
    if (result.error) throw result.error;
  }
  console.log(`Seeded ${STAFF.length} demo staff accounts.`);
}
