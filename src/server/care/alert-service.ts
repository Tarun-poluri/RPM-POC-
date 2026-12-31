import "server-only";
import { AppError } from "@/server/errors/app-error";
import { activeValues, labelOf, readLookups } from "@/server/clinic/lookups";
import { readSettings } from "@/server/clinic/settings";
import { writeAudit } from "@/server/staff/audit";
import { requireClinician } from "@/server/staff/context";
import type { Lookups } from "@/types/clinic-type";
import type { AlertDetail, AlertHistoryItem } from "@/types/staff-alert-type";
import {
  ALERT_LEVELS,
  ALERT_LIST_LIMIT,
  ALERT_RULES,
  ALERT_STATUSES,
  LIMITS,
  NO_DATA,
  STAFF_ROLE_LABELS,
} from "@/utils/constant";
import { toAlert, type AlertRow } from "./alerts";
import { readBaseline } from "./baseline-service";
import { ageOn, careData, formatWhen } from "./context";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_FOUND = "Alert not found.";
/** How many earlier check-ins and alerts the page lists. */
const EARLIER_LIMIT = 3;

type EventDetails = {
  step?: string;
  recipients?: number;
  by?: string;
  to?: string;
  owner?: string;
  outcome?: string;
  minutes?: number;
};
type EventRow = { id: string; kind: string; level: AlertRow["level"]; details: EventDetails; created_at: string };

type Row = Omit<AlertRow, "rpm_alert_events" | "owner"> & {
  patient_id: string;
  owner_id: string | null;
  owner: { full_name: string; status: string } | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
  resolve_note: string | null;
  rpm_alert_events: EventRow[];
};

/** Events written in one transaction carry one time, so they are also ordered by what follows what. */
const ORDER = ["opened", "updated", "raised", "notified"];
const rank = (kind: string) => (ORDER.includes(kind) ? ORDER.indexOf(kind) : ORDER.length);

const STEP_TARGETS: Record<string, string> = {
  urgent_nurse: "the nurses",
  urgent_doctor: "the doctors",
  urgent_on_call: "the on-call person",
  review_nurse: "the nurses",
  review_doctor: "the doctors",
};

const outcomeLabel = (lookups: Lookups, value: string | null | undefined) =>
  labelOf(lookups.alert_outcome, value, "No outcome recorded");

/** The words the history needs from the clinic's tables. */
type Words = { lookups: Lookups; reminderMinutes: number };

function historyText({ kind, level, details }: EventRow, { lookups, reminderMinutes }: Words): string {
  const texts: Record<string, string> = {
    opened: `Opened as ${ALERT_LEVELS[level]}.`,
    updated: "New readings added.",
    raised: `Raised to ${ALERT_LEVELS[level]}.`,
    notified: `Told ${STEP_TARGETS[details.step ?? ""] ?? "the team"} (${details.recipients}): in the app; messages in test mode, not sent.`,
    acknowledged: `Acknowledged by ${details.by}. Escalation stopped.`,
    handed_over: `${details.by} handed it to ${details.to}.`,
    owner_told: `${details.owner} told of the new check-in: in the app; messages in test mode, not sent.`,
    reminded: `Reminder to ${details.owner}: still open after ${details.minutes ?? reminderMinutes} minutes. Messages in test mode, not sent.`,
    resolved: `Resolved by ${details.by}: ${outcomeLabel(lookups, details.outcome)}.`,
  };
  return texts[kind] ?? kind;
}

const DONE_KINDS = ["acknowledged", "handed_over", "resolved"];

const toHistory = (events: EventRow[], words: Words): AlertHistoryItem[] =>
  [...events]
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || rank(a.kind) - rank(b.kind))
    .map((event) => ({
      id: event.id,
      time: formatWhen(event.created_at),
      text: historyText(event, words),
      tone: DONE_KINDS.includes(event.kind) ? "ok" : event.level,
    }));

/** A malformed id is an unknown alert, not a database error. */
function alertId(value: string): string {
  if (!UUID.test(value)) {
    throw new AppError(404, NOT_FOUND);
  }
  return value;
}

const one = <T>(value: T | T[] | null): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

/** The alert page. Row-level security hides other care teams' alerts. Opening it is recorded (BR-85). */
export async function getAlert(rawId: string): Promise<AlertDetail> {
  const id = alertId(rawId);
  const { supabase, member, careTeamId } = await requireClinician();
  const row = careData(
    await supabase
      .from("rpm_alerts")
      .select(
        `id, patient_id, rule, level, status, threshold_version, threshold_source, details, window_start,
         window_end, opened_at, outcome, owner_id, acknowledged_at, resolved_at, resolve_note,
         owner:rpm_staff!owner_id(full_name, status), rpm_threshold_versions(is_signed_off),
         rpm_alert_events(id, kind, level, details, created_at)`,
      )
      .eq("id", id)
      .maybeSingle(),
  ) as unknown as Row | null;
  if (!row) {
    throw new AppError(404, NOT_FOUND);
  }

  const [lookups, settings] = await Promise.all([readLookups(supabase), readSettings(supabase)]);
  const [patientResult, checkins, others, colleagues, baseline] = await Promise.all([
    supabase
      .from("rpm_patients")
      .select("id, code, full_name, email, date_of_birth, rpm_care_teams(name), rpm_family_members(name, relationship, email)")
      .eq("id", row.patient_id)
      .single(),
    supabase
      .from("rpm_checkins")
      .select("created_at, breathing, phlegm_changed")
      .eq("patient_id", row.patient_id)
      .order("created_at", { ascending: false })
      .limit(EARLIER_LIMIT),
    supabase
      .from("rpm_alerts")
      .select("rule, level, status, outcome, opened_at")
      .eq("patient_id", row.patient_id)
      .neq("id", id)
      .order("opened_at", { ascending: false })
      .limit(Math.min(EARLIER_LIMIT, ALERT_LIST_LIMIT)),
    supabase
      .from("rpm_staff")
      .select("id, full_name, role")
      .eq("care_team_id", careTeamId)
      .in("role", ["nurse", "doctor"])
      .eq("status", "active")
      .order("full_name"),
    readBaseline(supabase, row.patient_id),
  ]);
  const patient = careData(patientResult)!;
  await writeAudit(supabase, "Opened alert", patient.code);

  const team = one<{ name: string }>(patient.rpm_care_teams);
  const family = one<{ name: string; relationship: string; email: string | null }>(patient.rpm_family_members);
  const age = ageOn(patient.date_of_birth);
  const isMine = row.owner_id === member.id;
  const isOwnerInactive = !!row.owner && row.owner.status !== "active";
  const summary = toAlert({ ...row, owner: row.owner }, lookups);

  return {
    ...summary,
    fetchedAt: Date.now(),
    patient: {
      id: patient.id,
      name: patient.full_name,
      meta: [patient.code, age === null ? "" : `${age} y`, team?.name].filter(Boolean).join(" · "),
      email: patient.email ?? "",
      family: family?.email
        ? { label: `Email ${family.name} (${family.relationship})`, email: family.email }
        : null,
    },
    owner: row.owner?.full_name ?? null,
    isMine,
    isOwnerInactive,
    canHandOver: row.status === "acknowledged" && (isMine || isOwnerInactive),
    acknowledgedAt: row.acknowledged_at ? formatWhen(row.acknowledged_at) : null,
    minutesToAcknowledge: row.acknowledged_at
      ? Math.floor((Date.parse(row.acknowledged_at) - Date.parse(row.opened_at)) / 60_000)
      : null,
    resolution: row.resolved_at
      ? { outcome: outcomeLabel(lookups, row.outcome), note: row.resolve_note ?? "", at: formatWhen(row.resolved_at) }
      : null,
    history: toHistory(row.rpm_alert_events, { lookups, reminderMinutes: settings.urgentReminderMinutes }),
    outcomes: lookups.alert_outcome.filter((option) => option.isActive),
    colleagues: careData(colleagues)!
      .filter((person) => person.id !== row.owner_id)
      .map((person) => ({
        id: person.id,
        name: person.full_name,
        role: STAFF_ROLE_LABELS[person.role as "nurse" | "doctor"],
      })),
    measures: baseline.measures,
    earlier: [
      ...careData(checkins)!.map((item) => ({
        label: `${formatWhen(item.created_at)} check-in`,
        value: `Breathing: ${labelOf(lookups.breathing, item.breathing, NO_DATA)} · phlegm changed: ${item.phlegm_changed ? "yes" : "no"}`,
      })),
      ...careData(others)!.map((item) => ({
        label: `${formatWhen(item.opened_at)} · ${ALERT_LEVELS[item.level as AlertRow["level"]]} alert`,
        value:
          item.status === "resolved"
            ? `${ALERT_RULES[item.rule] ?? item.rule}. Resolved: ${outcomeLabel(lookups, item.outcome)}`
            : `${ALERT_RULES[item.rule] ?? item.rule}. ${ALERT_STATUSES[item.status as keyof typeof ALERT_STATUSES]}`,
      })),
    ],
  };
}

/** The database locks the alert, so the first of two acknowledgements wins (BR-48). */
export async function acknowledgeAlert(rawId: string): Promise<AlertDetail> {
  const id = alertId(rawId);
  const { supabase } = await requireClinician();
  const owner = careData(await supabase.rpc("rpm_acknowledge_alert", { p_alert_id: id })) as string | null;
  if (owner) {
    throw new AppError(409, `${owner} already owns this alert.`);
  }
  return getAlert(id);
}

export async function handOverAlert(rawId: string, staffId: unknown): Promise<AlertDetail> {
  const id = alertId(rawId);
  if (typeof staffId !== "string" || !UUID.test(staffId)) {
    throw new AppError(400, "Choose who to hand the alert to.");
  }
  const { supabase } = await requireClinician();
  careData(await supabase.rpc("rpm_hand_over_alert", { p_alert_id: id, p_staff_id: staffId }));
  return getAlert(id);
}

/** Only the owner resolves, with one outcome and an optional note (BR-51). */
export async function resolveAlert(rawId: string, outcome: unknown, note: unknown): Promise<AlertDetail> {
  const id = alertId(rawId);
  const { supabase } = await requireClinician();
  if (!activeValues((await readLookups(supabase)).alert_outcome).includes(outcome as string)) {
    throw new AppError(400, "Choose what happened.");
  }
  const text = note ?? "";
  if (typeof text !== "string" || text.trim().length > LIMITS.NOTE) {
    throw new AppError(400, `Keep the note to ${LIMITS.NOTE} characters.`);
  }
  careData(
    await supabase.rpc("rpm_resolve_alert", { p_alert_id: id, p_outcome: outcome, p_note: text.trim() }),
  );
  return getAlert(id);
}
