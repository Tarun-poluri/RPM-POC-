import "server-only";
import { AppError } from "@/server/errors/app-error";
import { readSettings, shortTime, spokenTime, workingDaysText } from "@/server/clinic/settings";
import { unwrap } from "@/server/patient/context";
import { writeAudit } from "@/server/staff/audit";
import { requireClinicAdmin } from "@/server/staff/context";
import type { createClient } from "@/server/supabase";
import type { ClinicSettings } from "@/types/clinic-type";
import type { OnCallData, OnCallDay } from "@/types/on-call-type";
import {
  HOLIDAY_NAME_LIMIT,
  ON_CALL_DAYS_SHOWN,
  ON_CALL_SHIFT_MAX_DAYS,
  STAFF_ROLE_LABELS,
  TEAM_ROLES,
} from "@/utils/constant";
import { coveredUntil, uncovered, type Span } from "@/utils/on-call-cover";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
const DAY_MS = 86_400_000;
/** India has one offset all year. */
const OFFSET = "+05:30";

type Client = Awaited<ReturnType<typeof createClient>>;

const format = (at: number, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", ...options }).format(at);
/** YYYY-MM-DD in India. */
const istDay = (at: number) => new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const clock = (at: number) => format(at, { hour: "2-digit", minute: "2-digit" });
const dayLabel = (at: number) => format(at, { weekday: "long", day: "numeric", month: "short" });
const moment = (at: number) =>
  `${clock(at)} ${format(at, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`;
const noon = (day: string) => Date.parse(`${day}T12:00${OFFSET}`);

/** A real calendar day: "2027-02-30" is refused rather than read as March. */
const isDay = (value: string) => DAY.test(value) && !Number.isNaN(noon(value)) && istDay(noon(value)) === value;

/** The Urgent steps as the engine takes them, with the short ones of demo teams where there are any. */
function urgentSteps(settings: ClinicSettings, hasDemoTeam: boolean) {
  const step = (minutes: number, demoMinutes: number, who: string) => ({
    time: `${minutes} min`,
    who: hasDemoTeam ? `${who} (demo teams: ${demoMinutes} min)` : who,
  });
  return [
    { time: "0 min", who: "Nurse of the patient's care team" },
    step(settings.urgentDoctorMinutes, settings.demoUrgentDoctorMinutes, "Doctor of the patient's care team"),
    step(settings.urgentOnCallMinutes, settings.demoUrgentOnCallMinutes, "Whoever is on call"),
  ];
}

async function readOnCall(supabase: Client): Promise<OnCallData> {
  const now = Date.now();
  const today = istDay(now);
  const [settings, demoTeams] = await Promise.all([
    readSettings(supabase),
    supabase.from("rpm_care_teams").select("id").eq("is_demo", true).limit(1),
  ]);
  const [staffRows, shiftRows, holidayRows] = await Promise.all([
    supabase.from("rpm_staff").select("id, full_name, email, role, status").order("full_name"),
    supabase
      .from("rpm_on_call_shifts")
      .select("id, staff_id, starts_at, ends_at")
      .gt("ends_at", new Date(now).toISOString())
      .order("starts_at"),
    supabase.from("rpm_public_holidays").select("day, name").gte("day", today).order("day"),
  ]);
  const members = unwrap(staffRows)!;
  const clinicians = members.filter(
    (row) => row.status === "active" && TEAM_ROLES.some((role) => role === row.role),
  );
  const shifts = unwrap(shiftRows)!.map((row) => {
    const member = members.find((item) => item.id === row.staff_id)!;
    return {
      id: row.id as string,
      staffId: row.staff_id as string,
      name: member.full_name as string,
      roleLabel: STAFF_ROLE_LABELS[member.role as keyof typeof STAFF_ROLE_LABELS],
      // The engine tells active staff only.
      isActive: member.status === "active",
      start: Date.parse(row.starts_at),
      end: Date.parse(row.ends_at),
    };
  });
  const covering = shifts.filter((shift) => shift.isActive);

  const onCallNow = [...new Set(covering.filter((shift) => shift.start <= now).map((shift) => shift.staffId))].map(
    (staffId) => {
      const own = covering.filter((shift) => shift.staffId === staffId);
      return { name: own[0].name, roleLabel: own[0].roleLabel, until: moment(coveredUntil(own, now)) };
    },
  );

  // Before the rota day starts, the running shift still belongs to the day before.
  const firstStart = Date.parse(`${today}T${settings.onCallDayStarts}${OFFSET}`);
  const first = firstStart > now ? firstStart - DAY_MS : firstStart;
  const days: OnCallDay[] = Array.from({ length: ON_CALL_DAYS_SHOWN }, (_, index) => {
    const start = first + index * DAY_MS;
    const end = start + DAY_MS;
    // What has already passed can no longer be fixed.
    const from = Math.max(start, now);
    const overlapping = covering.filter((shift) => shift.start < end && shift.end > from);
    const gaps = uncovered(overlapping as Span[], from, end);
    return {
      day: istDay(start),
      label: dayLabel(start),
      isToday: index === 0,
      people: [...new Set(overlapping.map((shift) => shift.name))],
      gaps: gaps.map((gap) => `${clock(gap.start)} to ${clock(gap.end)}`),
    };
  });

  return {
    onCallNow,
    days,
    dayStarts: settings.onCallDayStarts,
    workingHours: `${workingDaysText(settings.workingDays)}, ${shortTime(settings.workingStarts)} to ${shortTime(settings.workingEnds)}`,
    urgentSteps: urgentSteps(settings, !!unwrap(demoTeams)!.length),
    reviewDoctorAt: { time: settings.reviewDoctorAt, words: spokenTime(settings.reviewDoctorAt) },
    shifts: shifts.map((shift) => ({
      id: shift.id,
      name: shift.name,
      from: moment(shift.start),
      to: moment(shift.end),
      isActive: shift.isActive,
      isNow: shift.start <= now,
    })),
    holidays: unwrap(holidayRows)!.map((row) => ({
      day: row.day,
      label: format(noon(row.day), { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
      name: row.name,
    })),
    staff: clinicians.map((row) => {
      const roleLabel = STAFF_ROLE_LABELS[row.role as keyof typeof STAFF_ROLE_LABELS];
      // Two people can share a name; the email tells them apart.
      const isShared = clinicians.some((other) => other.id !== row.id && other.full_name === row.full_name);
      return { id: row.id, label: `${row.full_name} · ${roleLabel}${isShared ? ` · ${row.email}` : ""}` };
    }),
    today,
    fetchedAt: now,
  };
}

export async function getOnCall(): Promise<OnCallData> {
  const { supabase } = await requireClinicAdmin();
  return readOnCall(supabase);
}

/** An India date and time from the form, in milliseconds. */
function readTime(value: unknown, label: string) {
  if (typeof value !== "string" || !DATE_TIME.test(value) || !isDay(value.slice(0, 10))) {
    throw new AppError(400, `${label} must be a date and time`);
  }
  return Date.parse(`${value}${OFFSET}`);
}

/** Puts an active nurse or doctor on call (FEAT-14 1). */
export async function addShift(body: Record<string, unknown>): Promise<OnCallData> {
  const { supabase } = await requireClinicAdmin();
  const staffId = typeof body.staffId === "string" && UUID.test(body.staffId) ? body.staffId : null;
  const person = staffId
    ? unwrap(await supabase.from("rpm_staff").select("role, status").eq("id", staffId).maybeSingle())
    : null;
  if (!person || person.status !== "active" || !TEAM_ROLES.some((role) => role === person.role)) {
    throw new AppError(400, "Choose an active nurse or doctor");
  }
  const start = readTime(body.startsAt, "Start");
  const end = readTime(body.endsAt, "End");
  if (end <= start) {
    throw new AppError(400, "End must be after the start");
  }
  if (end <= Date.now()) {
    throw new AppError(400, "End must be in the future");
  }
  if (end - start > ON_CALL_SHIFT_MAX_DAYS * DAY_MS) {
    throw new AppError(400, `A shift can be ${ON_CALL_SHIFT_MAX_DAYS} days long at most`);
  }
  const startsAt = new Date(start).toISOString();
  const endsAt = new Date(end).toISOString();
  const overlapping = unwrap(
    await supabase
      .from("rpm_on_call_shifts")
      .select("id")
      .eq("staff_id", staffId)
      .lt("starts_at", endsAt)
      .gt("ends_at", startsAt)
      .limit(1),
  )!;
  if (overlapping.length) {
    throw new AppError(409, "This person is already on call for part of that time");
  }
  unwrap(await supabase.from("rpm_on_call_shifts").insert({ staff_id: staffId, starts_at: startsAt, ends_at: endsAt }));
  await writeAudit(supabase, `Added on-call shift (staff ${staffId}, ${startsAt} to ${endsAt})`);
  return readOnCall(supabase);
}

/** Takes a current or coming shift off the rota. Finished shifts stay as they were. */
export async function removeShift(id: string): Promise<OnCallData> {
  const { supabase } = await requireClinicAdmin();
  const removed = UUID.test(id)
    ? unwrap(
        await supabase
          .from("rpm_on_call_shifts")
          .delete()
          .eq("id", id)
          .gt("ends_at", new Date().toISOString())
          .select("staff_id, starts_at, ends_at"),
      )!
    : [];
  if (!removed.length) {
    throw new AppError(404, "Shift not found.");
  }
  const [shift] = removed;
  await writeAudit(supabase, `Removed on-call shift (staff ${shift.staff_id}, ${shift.starts_at} to ${shift.ends_at})`);
  return readOnCall(supabase);
}

/** A day the engine treats as not working (FEAT-14 6, BR-34). */
export async function addHoliday(body: Record<string, unknown>): Promise<OnCallData> {
  const { supabase } = await requireClinicAdmin();
  const day = typeof body.day === "string" ? body.day : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!isDay(day)) {
    throw new AppError(400, "Date is required");
  }
  if (day < istDay(Date.now())) {
    throw new AppError(400, "Date can't be in the past");
  }
  if (name.length < 2 || name.length > HOLIDAY_NAME_LIMIT) {
    throw new AppError(400, `Name must be 2 to ${HOLIDAY_NAME_LIMIT} characters`);
  }
  const { error } = await supabase.from("rpm_public_holidays").insert({ day, name });
  if (error?.code === "23505") {
    throw new AppError(409, "That date is already a holiday");
  }
  unwrap({ data: null, error });
  await writeAudit(supabase, `Added public holiday ${day}`);
  return readOnCall(supabase);
}

export async function removeHoliday(day: string): Promise<OnCallData> {
  const { supabase } = await requireClinicAdmin();
  const removed = isDay(day)
    ? unwrap(
        await supabase
          .from("rpm_public_holidays")
          .delete()
          .eq("day", day)
          .gte("day", istDay(Date.now()))
          .select("day"),
      )!
    : [];
  if (!removed.length) {
    throw new AppError(404, "Holiday not found.");
  }
  await writeAudit(supabase, `Removed public holiday ${day}`);
  return readOnCall(supabase);
}
