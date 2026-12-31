import "server-only";
import { AppError } from "@/server/errors/app-error";
import { readLookups } from "@/server/clinic/lookups";
import { unwrap } from "@/server/patient/context";
import { requireClinicAdmin } from "@/server/staff/context";
import type { AuditData } from "@/types/audit-type";
import {
  AUDIT_PAGE_SIZE,
  BASELINE_MEASURES,
  LIMIT_RULES,
  PATIENT_CODE_PATTERN,
  STAFF_ROLE_LABELS,
} from "@/utils/constant";

const PAGE = /^[1-9]\d{0,5}$/;
/** How an action names a colleague: by id, never by name. */
const STAFF_ID = /staff ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;
const TIMESTAMP = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})/g;

/** The stored keys an action may carry, as words. Checklist items are added from their lookup list. */
const WORDS = [
  ...LIMIT_RULES.map((item) => [item.rule, item.measure] as const),
  ...BASELINE_MEASURES.map((item) => [item.key, item.label] as const),
];

const moment = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

type Row = {
  id: string;
  staff_name: string;
  staff_role: keyof typeof STAFF_ROLE_LABELS;
  action: string;
  patient_code: string | null;
  created_at: string;
};

/**
 * Who did what, newest first: the whole log, or every entry for one patient code (FEAT-12 16).
 * Row-level security lets only a clinic admin read it. It holds no clinical data.
 */
export async function getAudit(rawCode: string | null, rawPage: string | null): Promise<AuditData> {
  const { supabase } = await requireClinicAdmin();
  const code = (rawCode ?? "").trim().toUpperCase();
  if (code && !PATIENT_CODE_PATTERN.test(code)) {
    throw new AppError(400, "Enter a patient code, for example P-0042");
  }
  if (rawPage !== null && !PAGE.test(rawPage)) {
    throw new AppError(400, "Page must be a number from 1");
  }
  const page = Number(rawPage ?? 1);
  const from = (page - 1) * AUDIT_PAGE_SIZE;

  let query = supabase
    .from("rpm_audit_log")
    .select("id, staff_name, staff_role, action, patient_code, created_at")
    .order("created_at", { ascending: false })
    .order("id");
  if (code) {
    query = query.eq("patient_code", code);
  }
  // One more than a page, to know whether older entries exist.
  const rows = unwrap(await query.range(from, from + AUDIT_PAGE_SIZE)) as Row[];
  const shown = rows.slice(0, AUDIT_PAGE_SIZE);

  const ids = [...new Set(shown.flatMap((row) => [...row.action.matchAll(STAFF_ID)].map((match) => match[1])))];
  const staff = ids.length
    ? (unwrap(await supabase.from("rpm_staff").select("id, full_name").in("id", ids)) as {
        id: string;
        full_name: string;
      }[])
    : [];
  const words = new Map<string, string>([
    ...WORDS,
    ...(await readLookups(supabase)).checklist_item.map((item) => [item.value, item.label] as const),
  ]);
  const key = new RegExp(`\\b(${[...words.keys()].join("|")})\\b`, "g");
  const describe = (action: string) =>
    action
      .replace(STAFF_ID, (match, id) => staff.find((item) => item.id === id)?.full_name ?? match)
      .replace(TIMESTAMP, moment)
      .replace(key, (found) => words.get(found)!);

  return {
    code,
    page,
    hasOlder: rows.length > AUDIT_PAGE_SIZE,
    entries: shown.map((row) => ({
      id: row.id,
      time: moment(row.created_at),
      who: `${row.staff_name} · ${STAFF_ROLE_LABELS[row.staff_role]}`,
      what: describe(row.action),
      patientCode: row.patient_code ?? "",
    })),
    fetchedAt: Date.now(),
  };
}
