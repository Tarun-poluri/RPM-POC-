import { expect, test } from "@playwright/test";
import { PATIENT_API } from "../src/utils/constant";

test("endpoints reject bad input", async ({ request }) => {
  const send = await request.post(PATIENT_API.SEND_CODE, { data: { mobile: "12", mode: "signin" } });
  expect(send.status()).toBe(400);
  expect((await send.json()).success).toBe(false);

  const verify = await request.post(PATIENT_API.VERIFY_CODE, { data: "not json" });
  expect(verify.status()).toBe(400);
});
