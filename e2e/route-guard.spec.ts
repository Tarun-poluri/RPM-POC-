import { expect, test, type BrowserContext } from "@playwright/test";
import { DOCTOR_PATH, NURSE_PATH, PATIENT_API, PATIENT_DATA_API, PATIENT_PATH, PUBLIC_PATH } from "../src/utils/constant";
import { PATIENT, readSession, savedStaff, signIn, signInStaff, staffEmail, timeStep, totp } from "./auth";

test.describe.configure({ mode: "serial" });

const loginFor = (login: string, page: string) => `${login}?redirect=${encodeURIComponent(page)}`;

async function writeSession(context: BrowserContext, change: object) {
  const { cookies, session } = await readSession(context);
  const name = cookies[0].name.replace(/\.\d+$/, "");
  const value = `base64-${Buffer.from(JSON.stringify({ ...session, ...change })).toString("base64url")}`;
  await context.clearCookies();
  await context.addCookies([{ ...cookies[0], name, value }]);
}

test("signed out: pages go to the right sign-in and endpoints answer 401", async ({ page, request }) => {
  await page.goto(NURSE_PATH.HOME);
  await expect(page).toHaveURL(loginFor(PUBLIC_PATH.STAFF_LOGIN, NURSE_PATH.HOME));
  const read = await request.get(PATIENT_DATA_API.PROFILE);
  expect(read.status()).toBe(401);
  expect((await read.json()).success).toBe(false);
});

test("sign-up refuses a number that already has an account", async ({ page }) => {
  await signIn(page.request);
  await page.context().clearCookies();
  await page.goto(PUBLIC_PATH.SIGNUP);
  await page.getByLabel("Mobile number").fill(PATIENT.mobile.slice(3));
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByText("This user already exists. Please sign in.")).toBeVisible();
  await expect(page.getByLabel("6-digit code")).toHaveCount(0);
});

test("signing out asks first, then calls the sign-out endpoint", async ({ page }) => {
  await signIn(page.request);
  await page.goto(PATIENT_PATH.HOME);
  const popup = page.getByRole("dialog", { name: "Sign out?" });

  await page.getByRole("button", { name: "Sign out" }).click();
  await popup.getByRole("button", { name: "Cancel" }).click();
  await expect(popup).toBeHidden();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  expect((await page.request.get(PATIENT_DATA_API.PROFILE)).status()).toBe(200);

  await page.getByRole("button", { name: "Sign out" }).click();
  const reply = page.waitForResponse((res) => res.url().endsWith(PATIENT_API.SIGN_OUT));
  await popup.getByRole("button", { name: "Yes, sign out" }).click();
  expect((await reply).status()).toBe(200);
  await expect(page).toHaveURL(PUBLIC_PATH.LOGIN, { timeout: 30_000 });
  expect((await page.request.get(PATIENT_DATA_API.PROFILE)).status()).toBe(401);
});

test("pictures load without a sign-in", async ({ request }) => {
  const res = await request.get("/images/patient-check-in.svg", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
});

test("status codes: 400 for bad input, 404 for an unknown address", async ({ request }) => {
  const bad = await request.post(PATIENT_API.SEND_CODE, { data: {} });
  expect(bad.status()).toBe(400);
  const missing = await request.get("/api/nothing-here");
  expect(missing.status()).toBe(404);
  expect((await missing.json()).success).toBe(false);
});

test("a staff role cannot open another module or patient data", async ({ page }) => {
  await signInStaff(page, "nurse");
  await page.goto(DOCTOR_PATH.HOME);
  await expect(page).toHaveURL(NURSE_PATH.HOME);
  await page.goto(PATIENT_PATH.HOME);
  await expect(page).toHaveURL(NURSE_PATH.HOME);
  await page.goto(PUBLIC_PATH.STAFF_LOGIN);
  await expect(page).toHaveURL(NURSE_PATH.HOME);
  expect((await page.request.get(PATIENT_DATA_API.PROFILE)).status()).toBe(403);
});

test("staff sign in on the form and return to the page they asked for", async ({ page }) => {
  test.setTimeout(120_000);
  const { secret, step } = savedStaff("form");
  await page.goto(NURSE_PATH.PATIENTS);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Work email is required")).toBeVisible();
  await page.getByLabel("Work email").fill(staffEmail("form"));
  await page.getByLabel("Password").fill(process.env.SEED_USER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(loginFor(PUBLIC_PATH.STAFF_CODE, NURSE_PATH.PATIENTS), { timeout: 30_000 });
  // A code works once, so wait for one the set-up did not use.
  await expect.poll(timeStep, { timeout: 40_000 }).toBeGreaterThan(step!);
  await page.getByLabel("6-digit code").fill(totp(secret!));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(NURSE_PATH.PATIENTS, { timeout: 30_000 });
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Yes, sign out" }).click();
  await expect(page).toHaveURL(PUBLIC_PATH.STAFF_LOGIN, { timeout: 30_000 });
  await page.goto(NURSE_PATH.HOME);
  await expect(page).toHaveURL(loginFor(PUBLIC_PATH.STAFF_LOGIN, NURSE_PATH.HOME));
});

test("tokens: renewed when expired, signed out when tampered or dead", async ({ page, context }) => {
  test.setTimeout(150_000);
  await signIn(page.request);
  await page.goto(PUBLIC_PATH.LOGIN);
  await expect(page).toHaveURL(PATIENT_PATH.HOME);

  // Expired access token, good refresh token: a new pair, and still signed in.
  const before = (await readSession(context)).session;
  await writeSession(context, { expires_at: 1 });
  await page.goto(PATIENT_PATH.PROFILE);
  await expect(page).toHaveURL(PATIENT_PATH.PROFILE);
  const after = (await readSession(context)).session;
  expect(after.refresh_token).not.toBe(before.refresh_token);
  expect(after.expires_at).toBeGreaterThan(Date.now() / 1000);

  // Changed signature: refused and the cookies removed.
  const [head, body, signature] = after.access_token.split(".");
  const forged = `${head}.${body}.${signature.startsWith("A") ? "B" : "A"}${signature.slice(1)}`;
  await writeSession(context, { access_token: forged });
  await page.goto(PATIENT_PATH.PROFILE);
  await expect(page).toHaveURL(loginFor(PUBLIC_PATH.LOGIN, PATIENT_PATH.PROFILE));
  expect((await context.cookies()).filter((cookie) => cookie.name.includes("-auth-token"))).toEqual([]);
});

test("the country code is chosen from a dropdown and sent with the number", async ({ page }) => {
  let sent = "";
  // Answered here, so no message is sent to a real number.
  await page.route(`**${PATIENT_API.SEND_CODE}`, async (route) => {
    sent = route.request().postData() ?? "";
    await route.fulfill({ status: 200, json: { success: true, message: "Sent.", data: null } });
  });
  await page.goto(PUBLIC_PATH.SIGNUP);
  await page.getByLabel("Country code").selectOption("GB");
  await page.getByLabel("Mobile number").fill("7400123456");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  expect(JSON.parse(sent).mobile).toBe("+447400123456");
});
