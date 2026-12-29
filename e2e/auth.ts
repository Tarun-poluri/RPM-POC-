import { expect, type APIRequestContext } from "@playwright/test";
import { PATIENT_API } from "../src/utils/constant";

/** Supabase test number with a fixed code, seeded by `npm run db:seed`. No message is sent. */
export const PATIENT = { mobile: "9000000001", code: "123456" };

/** Signs in through the endpoints, keeping the session cookies in `request`. */
export async function signIn(request: APIRequestContext, patient = PATIENT) {
  const send = () => request.post(PATIENT_API.SEND_CODE, { data: { ...patient, mode: "signup" } });
  // Auth makes a number wait a few seconds between codes.
  await expect.poll(async () => (await send()).status(), { timeout: 90_000, intervals: [6000] }).toBe(200);
  const verify = await request.post(PATIENT_API.VERIFY_CODE, { data: patient });
  expect(verify.status()).toBe(200);
}
