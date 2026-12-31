import { expect, test, type BrowserContext } from "@playwright/test";
import { DOCTOR_PATH, NURSE_PATH, PATIENT_API, PATIENT_DATA_API, PATIENT_PATH, PUBLIC_PATH } from "../src/utils/constant";
import { PATIENT, passwordStep, patientPassword, readSession, signIn, signInStaff, staffEmail } from "./auth";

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

test("sign-up refuses an email that already has an account", async ({ page }) => {
  await signIn(page.request);
  await page.context().clearCookies();
  await page.goto(PUBLIC_PATH.SIGNUP);
  await page.getByLabel("Email").fill(PATIENT.email);
  await page.getByLabel("Password", { exact: true }).fill("Another-pass-1");
  await page.getByLabel("Confirm password").fill("Another-pass-1");
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText("This user already exists. Please sign in.")).toBeVisible();
  await expect(page).toHaveURL(PUBLIC_PATH.SIGNUP);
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

test("after signing out, Back ends on the patient sign-in page", async ({ page }) => {
  await signIn(page.request);
  await page.goto(PATIENT_PATH.HOME);
  await page.getByRole("link", { name: /profile/i }).first().click();
  await expect(page).toHaveURL(PATIENT_PATH.PROFILE);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Yes, sign out" }).click();
  await expect(page).toHaveURL(PUBLIC_PATH.LOGIN, { timeout: 30_000 });

  await page.goBack();
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
});

test("after signing out, Back ends on the staff sign-in page", async ({ page }) => {
  await passwordStep(page.request, "form");
  await page.goto(NURSE_PATH.HOME);
  expect((await page.request.get(NURSE_PATH.HOME)).headers()["cache-control"]).toContain("no-store");
  await page.getByRole("link", { name: "Patients", exact: true }).first().click();
  await expect(page).toHaveURL(NURSE_PATH.PATIENTS);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Yes, sign out" }).click();
  await expect(page).toHaveURL(PUBLIC_PATH.STAFF_LOGIN, { timeout: 30_000 });

  await page.goBack();
  await expect(page).toHaveURL(/\/staff\/sign-in\?redirect=/);
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
  await expect(page.getByText("Test Form Nurse")).toHaveCount(0);
});

test("pictures load without a sign-in", async ({ request }) => {
  const res = await request.get("/images/patient-check-in.svg", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
});

test("status codes: 400 for bad input, 404 for an unknown address", async ({ request }) => {
  const bad = await request.post(PATIENT_API.SIGN_IN, { data: {} });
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
  await page.goto(NURSE_PATH.PATIENTS);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Work email is required")).toBeVisible();
  await page.getByLabel("Work email").fill(staffEmail("form"));
  await page.getByLabel("Password", { exact: true }).fill(process.env.SEED_USER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(NURSE_PATH.PATIENTS, { timeout: 30_000 });
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Yes, sign out" }).click();
  await expect(page).toHaveURL(PUBLIC_PATH.STAFF_LOGIN, { timeout: 30_000 });
  await expect(page.getByText("You've signed out.")).toBeVisible();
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

test("sign-up is refused for an email no clinic has added, and for a staff email", async ({ request }) => {
  const post = async (email: string) => {
    const res = await request.post(PATIENT_API.SIGN_UP, { data: { email, password: "Some-pass-123" } });
    return [res.status(), (await res.json()).message];
  };
  expect(await post(`nobody-${Date.now()}@patients.example`)).toEqual([
    403,
    "This email isn't registered with your clinic. Ask your nurse.",
  ]);
  expect(await post(staffEmail("nurse"))).toEqual([409, "This user already exists. Please sign in."]);
  // A staff sign-in is not a patient sign-in.
  const staff = await request.post(PATIENT_API.SIGN_IN, {
    data: { email: staffEmail("nurse"), password: patientPassword() },
  });
  expect(staff.status()).toBe(401);
});
