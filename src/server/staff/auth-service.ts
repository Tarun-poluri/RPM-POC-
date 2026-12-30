import "server-only";
import { AppError } from "@/server/errors/app-error";
import { unwrap } from "@/server/patient/context";
import { writeAudit } from "@/server/staff/audit";
import { requireStaff } from "@/server/staff/context";
import { createClient } from "@/server/supabase";
import type { StaffEnrolment, StaffFactor } from "@/types/staff-type";
import { PUBLIC_PATH } from "@/utils/constant";
import { ROLE_ROUTES, roleFromClaims } from "@/utils/roles";

const WRONG_CODE = "That code is wrong or has already been used. Wait for the next one.";

/** Email and password, the first of two steps (BR-77). */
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
    await requireStaff();
  } catch (refused) {
    await supabase.auth.signOut({ scope: "local" });
    throw refused;
  }
  return { next: PUBLIC_PATH.STAFF_CODE };
}

/** The member's authenticator: the one recorded for them, and all that Supabase holds. */
async function readFactors() {
  const { supabase, member } = await requireStaff();
  const pinned: string | null = unwrap(await supabase.rpc("rpm_my_factor"));
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) {
    throw new AppError(401, "Please sign in again.");
  }
  const factors = data.all.filter((factor) => factor.factor_type === "totp");
  return { supabase, member, pinned, factors };
}

export async function getFactor(): Promise<StaffFactor> {
  const { member, pinned, factors } = await readFactors();
  return { email: member.email, isSetUp: !!pinned || factors.some((factor) => factor.status === "verified") };
}

/** A new authenticator, only for a member who has none. */
export async function startEnrolment(): Promise<StaffEnrolment> {
  const { supabase, pinned, factors } = await readFactors();
  if (pinned || factors.some((factor) => factor.status === "verified")) {
    throw new AppError(409, "Your login code is already set up.");
  }
  // A set-up that was started and left is replaced.
  for (const factor of factors) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (error) {
      throw error;
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "RPM",
    friendlyName: `RPM ${Date.now()}`,
  });
  if (error) {
    throw new AppError(400, "We couldn't start the set-up. Please try again.");
  }
  const svg = data.totp.qr_code.slice(data.totp.qr_code.indexOf("<"));
  return { qrCode: `data:image/svg+xml;utf-8,${encodeURIComponent(svg)}`, secret: data.totp.secret };
}

/** The second step. Also finishes a set-up, since the first good code verifies the authenticator. */
export async function verifyStaffCode(code: string): Promise<{ next: string }> {
  const { supabase, member, pinned, factors } = await readFactors();
  const factor = pinned
    ? factors.find(({ id }) => id === pinned)
    : (factors.find(({ status }) => status === "verified") ?? factors[0]);
  if (!factor) {
    throw new AppError(
      409,
      pinned ? "Your login code needs resetting. Ask your clinic admin." : "Set up your authenticator app first.",
    );
  }
  if (!unwrap(await supabase.rpc("rpm_claim_code", { p_code: code }))) {
    throw new AppError(401, WRONG_CODE);
  }

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error?.status === 429) {
    throw new AppError(429, "Too many attempts. Please wait a minute.");
  }
  if (error) {
    throw new AppError(401, WRONG_CODE);
  }

  const isRegistered = unwrap(await supabase.rpc("rpm_register_factor"));
  const state = isRegistered ? unwrap(await supabase.rpc("rpm_staff_session", { p_touch: true })) : "refused";
  if (state !== "ok") {
    await supabase.auth.signOut({ scope: "local" });
    throw new AppError(403, "We couldn't sign you in. Ask your clinic admin.");
  }
  await writeAudit(supabase, pinned ? "Signed in" : "Set up login code and signed in");
  return { next: ROLE_ROUTES[member.role as keyof typeof ROLE_ROUTES].home };
}
