import "server-only";
import { AppError } from "@/server/errors/app-error";
import { createClient } from "@/server/supabase";
import { createAdminClient } from "@/server/supabase-admin";
import { unwrap } from "@/server/patient/context";
import { ERROR_MESSAGE, PATIENT_PATH } from "@/utils/constant";

const WRONG = "Wrong email or password.";
const EXISTS = "This user already exists. Please sign in.";
const NOT_REGISTERED = "This email isn't registered with your clinic. Ask your nurse.";

/**
 * Makes a login for a patient whom a nurse or doctor has already added with this email, then signs in.
 * The email is not verified (nothing is sent in this POC), so whoever knows it can claim the record.
 */
export async function signUp(email: string, password: string): Promise<{ next: string }> {
  const admin = createAdminClient();
  const { data: state, error: lookupError } = await admin.rpc("rpm_patient_signup_state", { p_email: email });
  if (lookupError) {
    throw lookupError;
  }
  if (state === "exists") {
    throw new AppError(409, EXISTS);
  }
  if (state !== "open") {
    throw new AppError(403, NOT_REGISTERED);
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "patient" },
  });
  if (error) {
    if (error.code === "email_exists") {
      throw new AppError(409, EXISTS);
    }
    if (error.code === "weak_password") {
      throw new AppError(400, "Choose a stronger password.");
    }
    throw new Error("The account could not be created.");
  }

  try {
    return await signIn(email, password);
  } catch (refused) {
    // Nothing else was made, so the login is taken back.
    await admin.auth.admin.deleteUser(data.user.id);
    throw refused;
  }
}

/** Signs in, then joins the login to the record staff created. */
export async function signIn(email: string, password: string): Promise<{ next: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.status === 429) {
    throw new AppError(429, "Too many attempts. Please wait a minute.");
  }
  if (error || !data.user) {
    throw new AppError(401, WRONG);
  }
  // A staff account is answered like a wrong password.
  if (data.user.app_metadata?.role !== "patient") {
    await supabase.auth.signOut({ scope: "local" });
    throw new AppError(401, WRONG);
  }

  const { data: patientId, error: linkError } = await supabase.rpc("rpm_link_patient");
  if (linkError || !patientId) {
    await supabase.auth.signOut({ scope: "local" });
    if (linkError) {
      throw linkError;
    }
    throw new AppError(403, NOT_REGISTERED);
  }

  const [patient, consents] = await Promise.all([
    supabase.from("rpm_patients").select("setup_completed_at").eq("id", patientId).single(),
    supabase.from("rpm_consents").select("kind").is("withdrawn_at", null),
  ]);
  if (new Set(unwrap(consents)?.map((row) => row.kind)).size < 2) {
    return { next: PATIENT_PATH.CONSENT };
  }
  return { next: unwrap(patient)?.setup_completed_at ? PATIENT_PATH.HOME : PATIENT_PATH.DETAILS };
}

/** Exchanges the refresh token for a new access token and refresh token. */
export async function refreshSession(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.refreshSession();
  if (error) {
    throw new AppError(401, ERROR_MESSAGE.SIGNED_OUT);
  }
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    throw new AppError(500, "We couldn't sign you out. Please try again.");
  }
}
