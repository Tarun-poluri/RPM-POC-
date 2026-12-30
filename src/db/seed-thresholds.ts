import { eq } from "drizzle-orm";
import { isDeepStrictEqual } from "node:util";
import { THRESHOLDS } from "../utils/thresholds";
import { db } from "./index";
import { thresholdVersions } from "./schema";

/** Copies the thresholds file into its version row. A version already stored is never rewritten. */
export async function seedThresholds() {
  const { version, signedOff, ...rules } = THRESHOLDS;
  await db.insert(thresholdVersions).values({ version, rules, isSignedOff: signedOff }).onConflictDoNothing();
  const [stored] = await db.select().from(thresholdVersions).where(eq(thresholdVersions.version, version));
  if (!isDeepStrictEqual(stored.rules, JSON.parse(JSON.stringify(rules)))) {
    throw new Error(`Thresholds version ${version} already differs. Raise the version in src/utils/thresholds.ts.`);
  }
  console.log(`Thresholds version ${version} is in the database (unsigned placeholders).`);
}
