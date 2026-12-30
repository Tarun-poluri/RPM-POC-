import "server-only";
import { AppError } from "@/server/errors/app-error";
import { createClient } from "@/server/supabase";
import { ROLE_ROUTES, roleFromClaims } from "@/utils/roles";

/** Email and password sign-in. The second step with a login code (BR-77) is not built yet. */
export async function signInStaff(email: string, password: string): Promise<{ next: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.status === 429) throw new AppError(429, "Too many attempts. Please wait a minute.");
  if (error || !data.user) throw new AppError(401, "Wrong email or password.");

  const role = roleFromClaims(data.user);
  if (!role || role === "patient") {
    await supabase.auth.signOut({ scope: "local" });
    throw new AppError(403, "This account has no staff access. Ask your clinic admin.");
  }
  return { next: ROLE_ROUTES[role].home };
}
