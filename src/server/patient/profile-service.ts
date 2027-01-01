import "server-only";
import { active, readLookups } from "@/server/clinic/lookups";
import type { PatientProfile, Watch } from "@/types/patient-type";
import { isRookConfigured } from "@/server/watch/rook-api";
import { requirePatient, unwrap, type PatientContext } from "./context";

export async function getWatch({ supabase, patient }: PatientContext): Promise<Watch> {
  const link = unwrap(
    await supabase.from("rpm_watch_links").select("linked").eq("patient_id", patient.id).maybeSingle(),
  );
  const reading = unwrap(
    await supabase
      .from("rpm_watch_daily")
      .select("day")
      .eq("patient_id", patient.id)
      .order("day", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  return { linked: link?.linked ?? false, lastReadingDay: reading?.day ?? null, live: isRookConfigured() };
}

export async function getProfile(): Promise<PatientProfile> {
  const context = await requirePatient();
  const { supabase, patient } = context;
  const mine = (table: string, columns: string) =>
    supabase.from(table).select(columns).eq("patient_id", patient.id);

  const [family, health, medicines, consents, watch, criticalSpo2, redFlags, lookups] = await Promise.all([
    mine("rpm_family_members", "name, relationship, email").maybeSingle(),
    mine("rpm_health_profiles", "breathlessness, conditions, oxygen, smoking").maybeSingle(),
    mine("rpm_medicines", "id, name, schedule").order("created_at"),
    mine("rpm_consents", "kind, given_at").is("withdrawn_at", null).order("given_at"),
    getWatch(context),
    supabase.rpc("rpm_my_critical_spo2"),
    supabase.rpc("rpm_my_red_flags"),
    readLookups(supabase),
  ]);
  const given = (unwrap(consents) ?? []) as unknown as { kind: string; given_at: string }[];
  const names = patient.full_name.trim().split(/\s+/);

  return {
    fetchedAt: Date.now(),
    name: patient.full_name,
    firstName: names[0],
    initials: names.map((part: string) => part[0]).slice(0, 2).join("").toUpperCase(),
    code: patient.code,
    dateOfBirth: patient.date_of_birth ?? "",
    gender: patient.gender ?? "",
    city: patient.city ?? "",
    email: patient.email ?? "",
    reminderTime: patient.reminder_time.slice(0, 5),
    careTeam: patient.rpm_care_teams?.name ?? "",
    clinicEmail: patient.rpm_care_teams?.clinic_email ?? "",
    setupCompleted: Boolean(patient.setup_completed_at),
    consentedOn: new Set(given.map((row) => row.kind)).size === 2 ? given[0].given_at : null,
    family: unwrap(family) as unknown as PatientProfile["family"],
    health: unwrap(health) as unknown as PatientProfile["health"],
    medicines: unwrap(medicines) as unknown as PatientProfile["medicines"],
    watch,
    criticalSpo2: Number(unwrap(criticalSpo2)),
    redFlags: (unwrap(redFlags) ?? []) as string[],
    options: {
      reminderTimes: active(lookups.reminder_time),
      genders: active(lookups.gender),
      breathlessness: active(lookups.breathlessness),
      conditions: active(lookups.condition),
      oxygen: active(lookups.oxygen),
      smoking: active(lookups.smoking),
      breathing: active(lookups.breathing),
    },
  };
}
