import "server-only";
import { AppError } from "@/server/errors/app-error";
import { createClient } from "@/server/supabase";

/** The signed-in patient and a client that acts as them. */
export async function requirePatient() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    throw new AppError(401, "Please sign in again.");
  }

  const patient = unwrap(
    await supabase
      .from("rpm_patients")
      .select("*, rpm_care_teams(name, clinic_name, clinic_phone)")
      .eq("auth_user_id", data.user.id)
      .maybeSingle(),
  );
  if (!patient) {
    throw new AppError(403, "This account isn't registered with your clinic.");
  }
  return { supabase, patient };
}

export type PatientContext = Awaited<ReturnType<typeof requirePatient>>;

/** Returns the data of a Supabase result, or throws so the error handler answers. */
export function unwrap<T>(result: { data: T; error: { code?: string; message: string } | null }): T {
  if (!result.error) {
    return result.data;
  }
  // Row-level security refused the write, which for patient data means consent is missing.
  if (result.error.code === "42501") {
    throw new AppError(403, "Please give your consent first.");
  }
  // A single row was asked for and there is none.
  if (result.error.code === "PGRST116") {
    throw new AppError(404, "Not found.");
  }
  if (result.error.code === "23505") {
    throw new AppError(409, "That is already saved.");
  }
  throw Object.assign(new Error(result.error.message), { name: `Database ${result.error.code}` });
}
