import "server-only";
import { unwrap } from "@/server/patient/context";
import type { createClient } from "@/server/supabase";
import type { LookupList, LookupOption, Lookups } from "@/types/clinic-type";

type Client = Awaited<ReturnType<typeof createClient>>;

const LISTS: LookupList[] = [
  "reminder_time",
  "gender",
  "breathlessness",
  "condition",
  "oxygen",
  "smoking",
  "breathing",
  "alert_outcome",
  "checklist_item",
];

/** The clinic's choices, each list in its order, read as the signed-in user. */
export async function readLookups(supabase: Client): Promise<Lookups> {
  const rows = unwrap(
    await supabase
      .from("rpm_lookup_options")
      .select("list, value, label, note, is_active, is_exclusive, is_default")
      .order("sort_order")
      .order("value"),
  ) as {
    list: LookupList;
    value: string;
    label: string;
    note: string;
    is_active: boolean;
    is_exclusive: boolean;
    is_default: boolean;
  }[];
  const lookups = Object.fromEntries(LISTS.map((list) => [list, [] as LookupOption[]])) as Lookups;
  for (const row of rows) {
    lookups[row.list]?.push({
      value: row.value,
      label: row.label,
      note: row.note,
      isActive: row.is_active,
      isExclusive: row.is_exclusive,
      isDefault: row.is_default,
    });
  }
  return lookups;
}

/** What a form may offer and an endpoint may accept. */
export const active = (options: LookupOption[]) => options.filter((option) => option.isActive);
export const activeValues = (options: LookupOption[]) => active(options).map((option) => option.value);

/** The words for a stored value, including a choice no longer offered. */
export const labelOf = (options: LookupOption[], value: string | null | undefined, missing = "Not entered") =>
  options.find((option) => option.value === value)?.label ?? missing;
