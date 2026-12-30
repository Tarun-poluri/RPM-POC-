import { eq } from "drizzle-orm";
import { db } from "./index";
import { onCallShifts, staff } from "./schema";

/** The POC's test on-call account (BR-41): the demo doctor, until the rota screen exists. */
const ACCOUNT = "doctor@clinic.example";

/** Safe to run again: it adds the shift only when there is none. */
export async function seedOnCall() {
  const [existing] = await db.select({ id: onCallShifts.id }).from(onCallShifts).limit(1);
  if (existing) {
    return;
  }
  const [member] = await db.select({ id: staff.id }).from(staff).where(eq(staff.email, ACCOUNT));
  await db.insert(onCallShifts).values({
    staffId: member.id,
    startsAt: new Date("2026-01-01T00:00:00+05:30"),
    endsAt: new Date("2100-01-01T00:00:00+05:30"),
  });
  console.log("Seeded the test on-call shift.");
}
