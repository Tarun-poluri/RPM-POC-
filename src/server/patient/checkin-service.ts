import "server-only";
import type { CheckinInput, CheckinSummary } from "@/types/patient-type";
import { BREATHING_OPTIONS } from "@/utils/constant";
import { requirePatient, unwrap } from "./context";

export async function createCheckin(input: CheckinInput) {
  const { supabase, patient } = await requirePatient();
  unwrap(
    await supabase.from("rpm_checkins").insert({
      patient_id: patient.id,
      breathing: input.breathing,
      phlegm_changed: input.phlegmChanged,
      inhaler_more: input.inhalerMore,
      fever: input.fever,
      spo2: input.spo2,
      by_family: input.byFamily,
      note: input.note || null,
    }),
  );
  return { urgent: input.breathing === "much_worse" };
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
  const yesNo = (value: boolean) => (value ? "Yes" : "No");
  const answers = row
    ? [
        { label: "Breathing", value: BREATHING_OPTIONS.find((item) => item.value === row.breathing)!.label },
        { label: "Phlegm changed", value: yesNo(row.phlegm_changed) },
        { label: "Rescue inhaler more", value: yesNo(row.inhaler_more) },
        { label: "Fever", value: yesNo(row.fever) },
        ...(row.spo2 ? [{ label: "SpO2 (your oximeter)", value: `${row.spo2}%` }] : []),
      ]
    : [];
  return { fetchedAt: Date.now(), answers };
}
