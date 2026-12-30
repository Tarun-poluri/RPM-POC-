import "server-only";
import { AppError } from "@/server/errors/app-error";
import { writeAudit } from "@/server/staff/audit";
import { requireClinician, requireDoctor } from "@/server/staff/context";
import type { PatientLimits } from "@/types/staff-patient-type";
import { BASELINE_MEASURES, LIMIT_RULES } from "@/utils/constant";
import { formatDuration } from "@/utils/format";
import { NOT_FOUND, careData, formatWhen, patientId } from "./context";
import { limitsInput, startingBaselineInput } from "./limits-validation";

type Client = Awaited<ReturnType<typeof requireClinician>>["supabase"];
type WatchRule = { direction: "above" | "below"; limit: number; days: number };
type BaselineRule = { direction: "above" | "below"; spreads: number; days: number };
type Rules = {
  criticalSpo2: number;
  watch: Record<string, WatchRule>;
  baseline: { rules: Record<string, BaselineRule> };
};
type Person = { full_name: string } | null;
type ChangeRow = {
  id: string;
  rule: string;
  limit_value: number | null;
  days: number | null;
  reason: string;
  created_at: string;
  by: Person;
};
type StartingRow = { id: string; measure: string; value: number; reason: string; created_at: string; by: Person };

/** How many past changes the screen lists. */
const HISTORY_LIMIT = 20;

/** The clinic's rule in words, from the newest thresholds version. */
function clinicDefault(rules: Rules, { rule, kind, unit }: (typeof LIMIT_RULES)[number]) {
  if (kind === "critical") {
    return `Below ${rules.criticalSpo2}% is Urgent`;
  }
  if (kind === "watch") {
    const watch = rules.watch[rule];
    const value = unit === "%" ? `${watch.limit}%` : `${watch.limit} ${unit}`;
    return `${watch.direction === "below" ? "Below" : "Above"} ${value} for ${watch.days} days in a row`;
  }
  const own = rules.baseline.rules[rule];
  return `More than ${own.spreads} times their usual spread ${own.direction} usual, ${own.days} days in a row`;
}

const startingValue = (measure: string, value: number) => {
  const found = BASELINE_MEASURES.find((item) => item.key === measure)!;
  return measure === "sleep_minutes" ? formatDuration(value) : `${value}${found.unit}`;
};

function history(changes: ChangeRow[], starting: StartingRow[]) {
  const entry = (row: ChangeRow | StartingRow, title: string) => ({
    at: row.created_at,
    id: row.id,
    title,
    detail: `${row.by?.full_name ?? "A doctor"}, ${formatWhen(row.created_at)}. Reason: ${row.reason}`,
  });
  return [
    ...changes.map((row) => {
      const rule = LIMIT_RULES.find((item) => item.rule === row.rule)!;
      const days = row.days === null ? "" : ` for ${row.days} days`;
      return entry(
        row,
        `${rule.measure}: ${row.limit_value === null ? "back to the clinic default" : `${row.limit_value} ${rule.unit}${days}`}`,
      );
    }),
    ...starting.map((row) =>
      entry(
        row,
        `Starting baseline, ${BASELINE_MEASURES.find((item) => item.key === row.measure)!.label}: ${startingValue(row.measure, row.value)}`,
      ),
    ),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, HISTORY_LIMIT)
    .map(({ id, title, detail }) => ({ id, title, detail }));
}

/** One patient's limits, starting values and past changes. Row-level security applies. */
async function readLimits(supabase: Client, id: string): Promise<PatientLimits> {
  const [patient, version, own, changes, starting, baselines] = await Promise.all([
    supabase.from("rpm_patients").select("code, full_name").eq("id", id).maybeSingle(),
    supabase
      .from("rpm_threshold_versions")
      .select("version, rules, is_signed_off")
      .order("version", { ascending: false })
      .limit(1)
      .single(),
    supabase
      .from("rpm_patient_thresholds")
      .select("rule, limit_value, days, created_at, by:rpm_staff!set_by(full_name)")
      .eq("patient_id", id),
    supabase
      .from("rpm_threshold_changes")
      .select("id, rule, limit_value, days, reason, created_at, by:rpm_staff!changed_by(full_name)")
      .eq("patient_id", id)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT),
    supabase
      .from("rpm_starting_baselines")
      .select("id, measure, value, reason, created_at, by:rpm_staff!set_by(full_name)")
      .eq("patient_id", id)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT),
    supabase.from("rpm_baselines").select("measure, source_days").eq("patient_id", id),
  ]);
  const found = careData(patient);
  if (!found) {
    throw new AppError(404, NOT_FOUND);
  }
  const clinic = careData(version) as { version: number; rules: Rules; is_signed_off: boolean };
  const overrides = careData(own) as unknown as {
    rule: string;
    limit_value: number;
    days: number | null;
    created_at: string;
    by: Person;
  }[];
  const startingRows = careData(starting) as unknown as StartingRow[];
  const stored = careData(baselines) as { measure: string; source_days: string[] }[];

  return {
    patientId: id,
    fetchedAt: Date.now(),
    code: found.code,
    name: found.full_name,
    version: clinic.version,
    isSignedOff: clinic.is_signed_off,
    limits: LIMIT_RULES.map((item) => {
      const override = overrides.find((row) => row.rule === item.rule);
      return {
        rule: item.rule,
        measure: item.measure,
        source: item.source,
        unit: item.unit,
        min: item.min,
        max: item.max,
        hasDays: item.kind !== "critical",
        clinicDefault: clinicDefault(clinic.rules, item),
        own: override
          ? {
              limit: override.limit_value,
              days: override.days,
              setBy: `${override.by?.full_name ?? "A doctor"}, ${formatWhen(override.created_at)}`,
            }
          : null,
      };
    }),
    starting: BASELINE_MEASURES.map((measure) => {
      const hasOwnBaseline = stored.some((row) => row.measure === measure.key && row.source_days.length > 0);
      // Newest first, so the first match is the one that counts.
      const current = startingRows.find((row) => row.measure === measure.key);
      return {
        measure: measure.key,
        label: measure.label,
        unit: measure.entry,
        min: measure.min,
        max: measure.max,
        hasOwnBaseline,
        current: current && !hasOwnBaseline ? startingValue(measure.key, current.value) : null,
      };
    }),
    history: history(careData(changes) as unknown as ChangeRow[], startingRows),
  };
}

/** Opening the screen is recorded (BR-85). */
export async function getLimits(rawId: string): Promise<PatientLimits> {
  const id = patientId(rawId);
  const { supabase } = await requireClinician();
  const limits = await readLimits(supabase, id);
  await writeAudit(supabase, "Opened patient limits", limits.code);
  return limits;
}

/** Who may, is settled before what was sent: a nurse gets 403 whatever the body. The database checks again. */
export async function setLimits(rawId: string, body: Record<string, unknown>): Promise<PatientLimits> {
  const id = patientId(rawId);
  const { supabase } = await requireDoctor();
  const { changes, reason } = limitsInput(body);
  careData(await supabase.rpc("rpm_set_patient_limits", { p_patient_id: id, p_changes: changes, p_reason: reason }));
  return readLimits(supabase, id);
}

export async function setStartingBaseline(rawId: string, body: Record<string, unknown>): Promise<PatientLimits> {
  const id = patientId(rawId);
  const { supabase } = await requireDoctor();
  const input = startingBaselineInput(body);
  careData(
    await supabase.rpc("rpm_set_starting_baseline", {
      p_patient_id: id,
      p_measure: input.measure,
      p_value: input.value,
      p_reason: input.reason,
    }),
  );
  return readLimits(supabase, id);
}
