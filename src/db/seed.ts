import { and, eq, inArray, isNull } from "drizzle-orm";
import { client, db } from "./index";
import { seedOnCall } from "./seed-on-call";
import { seedStaff } from "./seed-staff";
import { seedThresholds } from "./seed-thresholds";
import { careTeams, medicines, patients, staff, watchDaily } from "./schema";

/** Invented people and readings, on \`.example\` addresses that reach nobody. Safe to run again. */
const PATIENTS = [
  { code: "P-0036", fullName: "Lakshmi Iyer", dateOfBirth: "1958-03-14", city: "Chennai" },
  { code: "P-0037", fullName: "Ramesh Kumar", dateOfBirth: "1955-07-02", city: "Pune" },
  { code: "P-0038", fullName: "Meena Sharma", dateOfBirth: "1961-11-20", city: "Jaipur" },
  { code: "P-0039", fullName: "Joseph Mathew", dateOfBirth: "1952-01-09", city: "Kochi" },
  { code: "P-0040", fullName: "Fatima Shaikh", dateOfBirth: "1959-05-27", city: "Mumbai" },
  { code: "P-0041", fullName: "Gurpreet Singh", dateOfBirth: "1964-09-03", city: "Ludhiana" },
];
const MEDICINES = [
  { name: "Tiotropium inhaler", schedule: "Once a day" },
  { name: "Salbutamol inhaler (rescue)", schedule: "When needed" },
];
const DAYS = 28;

/** A small repeatable wobble, so charts are not flat lines. */
const wobble = (day: number, spread: number) => ((day * 7) % (spread * 2 + 1)) - spread;

async function seed() {
  // First: the engine refuses check-ins and ticks without a thresholds version.
  await seedThresholds();
  const team = { name: "Pulmonary A (demo)", clinicName: "Demo Clinic", clinicEmail: "care-team@clinic.example", isDemo: true };

  await db.insert(careTeams).values(team).onConflictDoUpdate({ target: careTeams.name, set: team });
  const [{ id: careTeamId }] = await db.select().from(careTeams).where(eq(careTeams.name, team.name));

  for (const [index, person] of PATIENTS.entries()) {
    const email = `${person.code.toLowerCase()}@patients.example`;
    await db.insert(patients).values({ ...person, email, careTeamId }).onConflictDoNothing();
    // Fill blanks only, so details a patient has changed are kept.
    await db
      .update(patients)
      .set({ dateOfBirth: person.dateOfBirth, city: person.city })
      .where(and(eq(patients.code, person.code), isNull(patients.dateOfBirth)));
    await db.update(patients).set({ email }).where(and(eq(patients.code, person.code), isNull(patients.email)));
    const [{ id }] = await db.select().from(patients).where(eq(patients.code, person.code));

    const has = await db.select().from(medicines).where(eq(medicines.patientId, id)).limit(1);
    if (!has.length) {
      await db.insert(medicines).values(MEDICINES.map((item) => ({ ...item, patientId: id })));
    }

    const readings = Array.from({ length: DAYS }, (_, offset) => {
      const day = new Date(Date.now() - (offset + 1) * 86_400_000);
      return {
        patientId: id,
        day: day.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
        restingHr: 80 + index * 3 + wobble(offset, 3),
        spo2Overnight: 93 - index + wobble(offset, 1),
        breathingRate: 16 + wobble(offset, 1),
        sleepMinutes: offset === 0 ? 310 : 420 + wobble(offset, 30),
        steps: 3200 + wobble(offset, 400) - index * 500,
      };
    });
    await db.insert(watchDaily).values(readings).onConflictDoNothing();
  }

  console.log(`Seeded ${PATIENTS.length} demo patients.`);
  await seedStaff();
  await seedOnCall();
  // The demo patients are under the demo doctor and already set up. Blanks only, as above.
  const [doctor] = await db.select({ id: staff.id }).from(staff).where(eq(staff.email, "doctor@clinic.example"));
  const codes = PATIENTS.map((person) => person.code);
  await db.update(patients).set({ doctorId: doctor.id }).where(and(inArray(patients.code, codes), isNull(patients.doctorId)));
  await db
    .update(patients)
    .set({ onboardedAt: new Date() })
    .where(and(inArray(patients.code, codes), isNull(patients.onboardedAt)));
  await client.end();
}

seed().catch((error: Error) => {
  console.error("Seed failed:", error.message, (error.cause as Error | undefined)?.message ?? "");
  process.exit(1);
});
