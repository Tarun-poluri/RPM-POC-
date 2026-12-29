import "server-only";
import { AppError } from "@/server/errors/app-error";
import { createClient } from "@/server/supabase";
import { unwrap } from "@/server/patient/context";
import type { PatientAuthMode } from "@/types/api-type";
import { PATIENT_PATH } from "@/utils/constant";

const toPhone = (mobile: string) => `+91${mobile}`;

export async function sendCode(mobile: string, mode: PatientAuthMode): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    phone: toPhone(mobile),
    options: { shouldCreateUser: mode === "signup" },
  });
  if (!error) return;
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
  const { error } = await supabase.auth.verifyOtp({ phone: toPhone(mobile), token, type: "sms" });
  if (error) throw new AppError(401, "That code is wrong or has expired.");

  const { data: patientId, error: linkError } = await supabase.rpc("rpm_link_patient");
  if (linkError || !patientId) {
    await supabase.auth.signOut();
    if (linkError) throw linkError;
    throw new AppError(403, "This number isn't registered with your clinic. Ask your nurse.");
  }

  const [patient, consents] = await Promise.all([
    supabase.from("rpm_patients").select("setup_completed_at").eq("id", patientId).single(),
    supabase.from("rpm_consents").select("kind").is("withdrawn_at", null),
  ]);
  if (new Set(unwrap(consents)?.map((row) => row.kind)).size < 2) return { next: PATIENT_PATH.CONSENT };
  return { next: unwrap(patient)?.setup_completed_at ? PATIENT_PATH.HOME : PATIENT_PATH.DETAILS };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw new AppError(500, "We couldn't sign you out. Please try again.");
}
