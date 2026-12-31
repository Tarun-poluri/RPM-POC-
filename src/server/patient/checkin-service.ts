import "server-only";
import { labelOf, readLookups } from "@/server/clinic/lookups";
import type { CheckinInput, CheckinSummary } from "@/types/patient-type";
import { NO_DATA } from "@/utils/constant";
import { requirePatient, unwrap } from "./context";

export async function createCheckin(input: CheckinInput) {
  const { supabase, patient } = await requirePatient();
  // The database applies the alert rules as it saves, and says whether any answer is urgent (BR-61).
  const saved = unwrap(
    await supabase
      .from("rpm_checkins")
      .insert({
        patient_id: patient.id,
        breathing: input.breathing,
        phlegm_changed: input.phlegmChanged,
        inhaler_more: input.inhalerMore,
        fever: input.fever,
        spo2: input.spo2,
        by_family: input.byFamily,
        note: input.note || null,
      })
      .select("urgent_reasons")
      .single(),
  )!;
  return { urgent: saved.urgent_reasons.length > 0 };
}

export async function getLatestCheckin(): Promise<CheckinSummary> {
  const { supabase, patient } = await requirePatient();
  const row = unwrap(
    await supabase
      .from("rpm_checkins")
      .select("*")
      .eq("patient_id", patient.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  const { breathing } = await readLookups(supabase);
  const yesNo = (value: boolean) => (value ? "Yes" : "No");
  const answers = row
    ? [
        { label: "Breathing", value: labelOf(breathing, row.breathing, NO_DATA) },
        { label: "Phlegm changed", value: yesNo(row.phlegm_changed) },
        { label: "Rescue inhaler more", value: yesNo(row.inhaler_more) },
        { label: "Fever", value: yesNo(row.fever) },
        ...(row.spo2 ? [{ label: "SpO2 (your oximeter)", value: `${row.spo2}%` }] : []),
      ]
    : [];
  return { fetchedAt: Date.now(), answers };
}
