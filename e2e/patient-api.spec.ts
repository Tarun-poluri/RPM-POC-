import { expect, test } from "@playwright/test";
import { PATIENT_API } from "../src/utils/constant";

test("endpoints reject bad input", async ({ request }) => {
  const signIn = await request.post(PATIENT_API.SIGN_IN, { data: { email: "12", password: "x" } });
  expect(signIn.status()).toBe(400);
  expect((await signIn.json()).success).toBe(false);

  const weak = await request.post(PATIENT_API.SIGN_UP, { data: { email: "a@patients.example", password: "short" } });
  expect(weak.status()).toBe(400);

  const broken = await request.post(PATIENT_API.SIGN_UP, { data: "not json" });
  expect(broken.status()).toBe(400);
});
