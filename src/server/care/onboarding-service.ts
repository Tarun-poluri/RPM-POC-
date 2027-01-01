import "server-only";
import { AppError } from "@/server/errors/app-error";
import { active, activeValues, labelOf, readLookups } from "@/server/clinic/lookups";
import { writeAudit } from "@/server/staff/audit";
import { requireClinician } from "@/server/staff/context";
import type { Onboarding, PatientSetup } from "@/types/staff-patient-type";
import { NOT_FOUND, ageOn, careData, formatWhen, patientId } from "./context";

type Client = Awaited<ReturnType<typeof requireClinician>>["supabase"];

/** The patient's row, or 404 for one outside the care team. */
async function findPatient(supabase: Client, id: string) {
  const patient = careData(
    await supabase
      .from("rpm_patients")
      .select(
        `id, code, full_name, email, date_of_birth, gender, city, reminder_time, watch_loan, auth_user_id,
         onboarded_at, doctor:rpm_staff!doctor_id(full_name), rpm_care_teams(name)`,
      )
      .eq("id", id)
      .maybeSingle(),
  );
  if (!patient) {
    throw new AppError(404, NOT_FOUND);
  }
  return patient;
}

/** Where the checklist stands: the patient's own steps are read, the nurse's are what was ticked. */
async function readOnboarding(supabase: Client, patient: Awaited<ReturnType<typeof findPatient>>): Promise<Onboarding> {
  const mine = (table: string, columns: string) => supabase.from(table).select(columns).eq("patient_id", patient.id);
  const lookups = await readLookups(supabase);
  const [consents, health, link, reading, ticked] = await Promise.all([
    mine("rpm_consents", "kind").is("withdrawn_at", null),
    mine("rpm_health_profiles", "patient_id").maybeSingle(),
    mine("rpm_watch_links", "linked").maybeSingle(),
    mine("rpm_watch_daily", "day").limit(1),
    mine("rpm_onboarding_items", "item").eq("done", true),
  ]);
  const kinds = careData(consents) as unknown as { kind: string }[];
  const done = new Set((careData(ticked) as unknown as { item: string }[]).map((row) => row.item));
  const step = (key: string, label: string, isDone: boolean, note = "") => ({ key, label, note, done: isDone });

  return {
    patientId: patient.id,
    phone: [
      step("signed_up", "Signed up with their email", !!patient.auth_user_id),
      step(
        "consent",
        "Consent given: monitoring, and sharing with the care team",
        new Set(kinds.map((row) => row.kind)).size === 2,
      ),
      step("details", "Details and health filled in", !!patient.city && !!patient.gender && !!careData(health)),
      step("watch_linked", "Fitness watch linked", !!(careData(link) as { linked?: boolean } | null)?.linked),
      step(
        "first_data",
        "First watch data arrived",
        (careData(reading) as unknown as unknown[]).length > 0,
        "The patient doesn't leave until data arrives.",
      ),
    ],
    nurse: active(lookups.checklist_item).map((item) => ({ ...item, key: item.value })).map((item) => step(item.key, item.label, done.has(item.key), item.note)),
    isFinished: !!patient.onboarded_at,
    fetchedAt: Date.now(),
  };
}

export async function getOnboarding(rawId: string): Promise<Onboarding> {
  const id = patientId(rawId);
  const { supabase } = await requireClinician();
  return readOnboarding(supabase, await findPatient(supabase, id));
}

/** The checklist page. Opening it is recorded (BR-85); refreshing the checklist is not. */
export async function getPatientSetup(rawId: string): Promise<PatientSetup> {
  const id = patientId(rawId);
  const { supabase } = await requireClinician();
  const patient = await findPatient(supabase, id);
  const lookups = await readLookups(supabase);
  const [onboarding, link] = await Promise.all([
    readOnboarding(supabase, patient),
    supabase
      .from("rpm_outbox")
      .select("created_at")
      .eq("patient_id", id)
      .eq("kind", "signup_link")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  await writeAudit(supabase, "Opened setup checklist", patient.code);

  const queued = careData(link);
  const [doctor] = [patient.doctor].flat() as ({ full_name: string } | null)[];
  const [team] = [patient.rpm_care_teams].flat() as ({ name: string } | null)[];
  const age = ageOn(patient.date_of_birth);
  return {
    id,
    code: patient.code,
    name: patient.full_name,
    details: [
      { label: "Email", value: patient.email || "Not entered" },
      { label: "Age", value: age === null ? "Not entered" : String(age) },
      { label: "Reminder time", value: labelOf(lookups.reminder_time, patient.reminder_time.slice(0, 5)) },
      { label: "Care team", value: team?.name ?? "" },
      { label: "Doctor", value: doctor?.full_name ?? "Not assigned" },
      { label: "Watch on loan", value: patient.watch_loan || "Not entered" },
    ],
    signupLinkAt: queued ? formatWhen(queued.created_at) : null,
    onboarding,
  };
}

export async function setOnboardingItem(rawId: string, item: unknown, done: unknown): Promise<Onboarding> {
  const id = patientId(rawId);
  const { supabase } = await requireClinician();
  if (!activeValues((await readLookups(supabase)).checklist_item).includes(item as string)) {
    throw new AppError(400, "Checklist item is required");
  }
  if (typeof done !== "boolean") {
    throw new AppError(400, "Done is required");
  }
  careData(await supabase.rpc("rpm_set_onboarding_item", { p_patient_id: id, p_item: item, p_done: done }));
  return readOnboarding(supabase, await findPatient(supabase, id));
}

export async function finishOnboarding(rawId: string): Promise<Onboarding> {
  const id = patientId(rawId);
  const { supabase } = await requireClinician();
  careData(await supabase.rpc("rpm_finish_onboarding", { p_patient_id: id }));
  return readOnboarding(supabase, await findPatient(supabase, id));
}
