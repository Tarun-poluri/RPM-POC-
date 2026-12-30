import "server-only";
import { AppError } from "@/server/errors/app-error";
import { createClient } from "@/server/supabase";
import { unwrap } from "@/server/patient/context";
import type { PatientAuthMode } from "@/types/api-type";
import { ERROR_MESSAGE, PATIENT_PATH } from "@/utils/constant";

export async function sendCode(mobile: string, mode: PatientAuthMode): Promise<void> {
  const supabase = await createClient();
  if (mode === "signup") {
    const { data: signedUp, error: lookupError } = await supabase.rpc("rpm_is_signed_up", { p_phone: mobile });
    if (lookupError) {
      throw lookupError;
    }
    if (signedUp) {
      throw new AppError(409, "This user already exists. Please sign in.");
    }
  }
  const { error } = await supabase.auth.signInWithOtp({
    phone: mobile,
    options: { shouldCreateUser: mode === "signup" },
  });
  if (!error) {
    return;
  }
  if (error.status === 429) {
    throw new AppError(429, "Please wait a minute before asking for another code.");
  }
  throw new AppError(
    400,
    mode === "signin"
      ? "We couldn't send a code. If this is your first time, sign up instead."
      : "We couldn't send a code to this number. Check it, or ask your nurse.",
  );
}

/** Signs in, then joins the login to the record the nurse created. */
export async function verifyCode(mobile: string, token: string): Promise<{ next: string }> {
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ phone: mobile, token, type: "sms" });
  if (error) {
    throw new AppError(401, "That code is wrong or has expired.");
  }

  const { data: patientId, error: linkError } = await supabase.rpc("rpm_link_patient");
  if (linkError || !patientId) {
    await supabase.auth.signOut();
    if (linkError) {
      throw linkError;
    }
    throw new AppError(403, "This number isn't registered with your clinic. Ask your nurse.");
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
