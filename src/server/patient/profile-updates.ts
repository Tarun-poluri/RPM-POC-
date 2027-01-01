import "server-only";
import type { DetailsInput, HealthAnswers } from "@/types/patient-type";
import { NOTICE_VERSION } from "@/utils/constant";
import { AppError } from "@/server/errors/app-error";
import { isRookConfigured, revokeRook, rookConnection, rookDay } from "@/server/watch/rook-api";
import { readToday } from "@/server/watch/rook-today";
import { requirePatient, unwrap } from "./context";

export async function giveConsent() {
  const { supabase, patient } = await requirePatient();
  const existing = unwrap(
    await supabase.from("rpm_consents").select("kind").eq("patient_id", patient.id).is("withdrawn_at", null),
  ) as { kind: string }[];
  const missing = ["monitoring", "care_team_sharing"].filter((kind) => !existing.some((row) => row.kind === kind));
  if (!missing.length) {
    return;
  }
  unwrap(
    await supabase
      .from("rpm_consents")
      .insert(missing.map((kind) => ({ patient_id: patient.id, kind, notice_version: NOTICE_VERSION }))),
  );
}

export async function saveDetails(input: DetailsInput) {
  const { supabase, patient } = await requirePatient();
  unwrap(
    await supabase
      .from("rpm_patients")
      .update({
        full_name: input.name,
        date_of_birth: input.dateOfBirth,
        gender: input.gender,
        city: input.city,
        reminder_time: input.reminderTime,
      })
      .eq("id", patient.id),
  );
  if (input.family) {
    unwrap(await supabase.from("rpm_family_members").upsert({ patient_id: patient.id, ...input.family }));
  } else {
    unwrap(await supabase.from("rpm_family_members").delete().eq("patient_id", patient.id));
  }
}

export async function saveReminder(reminderTime: string) {
  const { supabase, patient } = await requirePatient();
  unwrap(await supabase.from("rpm_patients").update({ reminder_time: reminderTime }).eq("id", patient.id));
}

export async function saveHealth(answers: HealthAnswers) {
  const { supabase, patient } = await requirePatient();
  unwrap(
    await supabase
      .from("rpm_health_profiles")
      .upsert({ patient_id: patient.id, ...answers, updated_at: new Date().toISOString() }),
  );
}

export async function addMedicine(name: string, schedule: string) {
  const { supabase, patient } = await requirePatient();
  unwrap(await supabase.from("rpm_medicines").insert({ patient_id: patient.id, name, schedule }));
}

/** Data is taken only while linked, so disconnecting stops it even if ROOK can't be reached (BR-103). */
export async function setWatchLink(linked: boolean) {
  const { supabase, patient } = await requirePatient();
  unwrap(await supabase.rpc("rpm_set_watch_link", { p_linked: linked }));
  if (!linked && isRookConfigured()) {
    await revokeRook(patient.id).catch(() => undefined);
  }
}

/** The signed-in patient's record id, once ROOK is set up and their watch is linked. */
async function linkedPatient() {
  const { supabase, patient } = await requirePatient();
  if (!isRookConfigured()) {
    throw new AppError(409, "The watch service is not set up yet.");
  }
  const link = unwrap(
    await supabase.from("rpm_watch_links").select("linked").eq("patient_id", patient.id).maybeSingle(),
  );
  if (!link?.linked) {
    throw new AppError(409, "Connect your fitness watch first.");
  }
  return patient.id as string;
}

export async function getWatchToday() {
  const id = await linkedPatient();
  // Days in India, as YYYY-MM-DD.
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
  const now = Date.now();
  return readToday(await rookDay(id, day.format(now), day.format(now - 86_400_000)));
}

/** ROOK knows the patient by their random record id only: it refuses the hyphen in a patient code. */
export async function getWatchConnection() {
  return rookConnection(await linkedPatient());
}

export async function completeSetup() {
  const { supabase } = await requirePatient();
  const { error } = await supabase.rpc("rpm_complete_setup");
  if (error) {
    throw new AppError(409, "Finish your consent and health questions first.");
  }
}
