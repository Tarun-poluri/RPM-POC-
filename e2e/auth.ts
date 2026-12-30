import { expect, type APIRequestContext } from "@playwright/test";
import { config } from "dotenv";
import { PATIENT_API, STAFF_API } from "../src/utils/constant";

config({ path: ".env.local", quiet: true });

/** Supabase test number with a fixed code, seeded by `npm run db:seed`. No message is sent. */
export const PATIENT = { mobile: "+919000000001", code: "123456" };

/** Signs in through the endpoints, keeping the session cookies in `request`. */
export async function signIn(request: APIRequestContext, patient = PATIENT) {
  let mode = "signup";
  const send = async () => {
    const res = await request.post(PATIENT_API.SEND_CODE, { data: { ...patient, mode } });
    if (res.status() === 409) mode = "signin";
    return res;
  };
  // Auth makes a number wait a few seconds between codes.
  await expect.poll(async () => (await send()).status(), { timeout: 90_000, intervals: [6000] }).toBe(200);
  const verify = await request.post(PATIENT_API.VERIFY_CODE, { data: patient });
  expect(verify.status()).toBe(200);
}

/** A seeded demo staff account, e.g. "nurse". */
export async function signInStaff(request: APIRequestContext, name: string) {
  const res = await request.post(STAFF_API.SIGN_IN, {
    data: { email: `${name}@clinic.example`, password: process.env.SEED_USER_PASSWORD },
  });
  expect(res.status()).toBe(200);
}
