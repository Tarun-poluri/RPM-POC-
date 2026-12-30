import { createClient } from "@supabase/supabase-js";
import { and, eq, isNull, sql } from "drizzle-orm";
import { client, db } from "../db/index";
import { careTeams, checkins, patients, staff, watchLinks } from "../db/schema";
import { seedThresholds } from "../db/seed-thresholds";
import { ROOK_SIGNATURE_HEADER, WEBHOOK_API } from "../utils/constant";
import { CAST, LIVE_DEMO, SIM_STAFF, SIM_TEAM, type SimPatient } from "./cast";
import { dailySummary, linkRevoked, sign, timeOn, type WatchEvent } from "./events";

/**
 * `npm run db:simulate` adds the simulated patients and tops their history up to yesterday. It only ever adds,
 * and only touches the simulator's own team; run it again to bring the history up to date.
 *
 * `npm run db:simulate -- red-flag` or `-- flare-up` sends one urgent check-in, to show the 1 and 3 minute
 * escalation steps live.
 *
 * Watch data goes to the webhook of the running app (`SIMULATOR_URL`, else `NEXT_PUBLIC_APP_URL`).
 */
const PARALLEL = 4;

const now = () => new Date();
const ago = (days: number) => new Date(Date.now() - days * 86_400_000);

/** Creates the sign-ins and staff records that are missing. An existing one is left alone. */
async function staffIds(careTeamId: string) {
  const ids = {} as Record<keyof typeof SIM_STAFF, string>;
  for (const [key, person] of Object.entries(SIM_STAFF)) {
    const find = () => db.select({ id: staff.id }).from(staff).where(eq(staff.email, person.email));
    let [row] = await find();
    if (!row) {
      const password = process.env.SEED_USER_PASSWORD;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!password || !serviceKey) {
        throw new Error("Set SEED_USER_PASSWORD and SUPABASE_SERVICE_ROLE_KEY in .env.local.");
      }
      const { auth } = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
        auth: { persistSession: false },
      });
      const { data, error } = await auth.admin.createUser({
        email: person.email,
        password,
        email_confirm: true,
        app_metadata: { role: person.role },
      });
      if (error) {
        throw error;
      }
      await db.insert(staff).values({ ...person, careTeamId, authUserId: data.user.id, status: "active" });
      [row] = await find();
      console.log(`Added the demo sign-in ${person.email}.`);
    }
    ids[key as keyof typeof SIM_STAFF] = row.id;
  }
  return ids;
}

async function simTeam() {
  await db.insert(careTeams).values(SIM_TEAM).onConflictDoNothing();
  const [team] = await db.select().from(careTeams).where(eq(careTeams.name, SIM_TEAM.name));
  if (!team.isDemo) {
    throw new Error(`The care team "${SIM_TEAM.name}" is not a demo team.`);
  }
  return team.id;
}

/** The patient's row, only if it is one of ours. */
async function simulated(code: string, careTeamId: string) {
  const [row] = await db.select().from(patients).where(eq(patients.code, code));
  if (row && (!row.isSimulated || row.careTeamId !== careTeamId)) {
    throw new Error(`${code} is not a simulated patient of the simulator team. Nothing was changed.`);
  }
  return row;
}

async function send(event: WatchEvent) {
  const base = process.env.SIMULATOR_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  const secret = process.env.ROOK_WEBHOOK_SECRET;
  if (!base || !secret) {
    throw new Error("Set ROOK_WEBHOOK_SECRET and SIMULATOR_URL or NEXT_PUBLIC_APP_URL in .env.local.");
  }
  const body = JSON.stringify(event);
  const url = new URL(WEBHOOK_API.ROOK, base);
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", [ROOK_SIGNATURE_HEADER]: sign(body, secret) },
    body,
  }).catch(() => {
    throw new Error(`No app at ${url.origin}. Start it, or set SIMULATOR_URL.`);
  });
  if (!res.ok) {
    throw new Error(`The webhook answered ${res.status}.`);
  }
}

function watchEvents(person: SimPatient) {
  const events: WatchEvent[] = [];
  // Oldest first, as a watch would have sent them.
  for (let before = person.historyDays; before >= 1; before--) {
    const values = person.values(before);
    if (values) {
      events.push(dailySummary(person.code, before, values));
    }
  }
  if (person.delivery === "newest_first") {
    events.reverse();
  }
  if (person.revokedOn) {
    events.push(linkRevoked(person.code, person.revokedOn));
  }
  return person.delivery === "twice" ? events.flatMap((event) => [event, event]) : events;
}

/** One "nothing has changed" check-in a day, at 9 am, for days that have none. */
async function addCheckins(patientId: string, person: SimPatient) {
  const days: number[] = [];
  for (let before = person.historyDays - 1; before >= person.lastCheckin; before--) {
    days.push(before);
  }
  const existing = await db
    .select({ day: sql<string>`to_char(${checkins.createdAt} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')` })
    .from(checkins)
    .where(eq(checkins.patientId, patientId));
  const taken = new Set(existing.map((row) => row.day));
  const rows = days
    .map((before) => timeOn(before, "09:00"))
    .filter((at) => !taken.has(at.slice(0, 10)))
    .map((at) => ({
      patientId,
      breathing: "same" as const,
      phlegmChanged: false,
      inhalerMore: false,
      fever: false,
      createdAt: new Date(at),
    }));
  if (rows.length) {
    await db.insert(checkins).values(rows);
  }
}

async function load(person: SimPatient, careTeamId: string, doctorId: string) {
  let row = await simulated(person.code, careTeamId);
  if (!row) {
    const { code, fullName, phone, dateOfBirth } = person;
    await db
      .insert(patients)
      .values({ code, fullName, phone, dateOfBirth, careTeamId, doctorId, isSimulated: true, city: "Demo City" })
      .onConflictDoNothing();
    row = await simulated(person.code, careTeamId);
    if (!row) {
      throw new Error(`${person.code} could not be added: its phone number is already in use.`);
    }
  }
  await db
    .insert(watchLinks)
    .values({ patientId: row.id, linked: true, linkedAt: ago(person.historyDays + 1) })
    .onConflictDoNothing();

  // The engine starts on a patient once `onboardedAt` is set, so it never judges half a history.
  const isNew = !row.onboardedAt;
  if (isNew || person.stops !== "watch") {
    for (const event of watchEvents(person)) {
      await send(event);
    }
  }
  if (isNew || person.stops !== "checkins") {
    await addCheckins(row.id, person);
  }
  if (isNew && person.stops === "watch" && !person.revokedOn) {
    // The webhook notes when data arrived, which is now. A dead battery's last data came days ago.
    await db
      .update(watchLinks)
      .set({ lastSyncedAt: ago(2) })
      .where(eq(watchLinks.patientId, row.id));
  }
  await db
    .update(patients)
    .set({ onboardedAt: ago(person.historyDays) })
    .where(and(eq(patients.id, row.id), isNull(patients.onboardedAt)));
  console.log(`${person.code} ${isNew ? "added" : "topped up"}: ${person.story}`);
}

async function seed() {
  await seedThresholds();
  const careTeamId = await simTeam();
  const { doctor } = await staffIds(careTeamId);
  const queue = [...CAST];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let person = queue.shift(); person; person = queue.shift()) {
        await load(person, careTeamId, doctor);
      }
    }),
  );
  console.log(`Done: ${CAST.length} simulated patients in "${SIM_TEAM.name}".`);
}

/** A check-in saved as the patient screen saves it, so the database's rules run on it. */
async function liveDemo(name: keyof typeof LIVE_DEMO) {
  const code = LIVE_DEMO[name];
  const row = await simulated(code, await simTeam());
  if (!row) {
    throw new Error("Run `npm run db:simulate` first.");
  }
  await db.insert(checkins).values({
    patientId: row.id,
    breathing: "much_worse",
    phlegmChanged: false,
    inhalerMore: true,
    fever: false,
    createdAt: now(),
  });
  console.log(`${code}: urgent check-in saved. Nurse now, doctor after 1 minute, on call after 3 minutes.`);
  console.log("Resolve the alert in the app before running this again.");
}

async function main() {
  const [command] = process.argv.slice(2);
  if (!command) {
    await seed();
  } else if (command === "red-flag" || command === "flare-up") {
    await liveDemo(command);
  } else {
    throw new Error("Use no argument, red-flag or flare-up.");
  }
  await client.end();
}

main().catch((error: Error) => {
  console.error("Simulator failed:", error.message, (error.cause as Error | undefined)?.message ?? "");
  process.exit(1);
});
