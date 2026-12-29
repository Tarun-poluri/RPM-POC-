import { expect, test, type Page } from "@playwright/test";
import {
  CLINIC_ADMIN_PATH,
  DOCTOR_PATH,
  EMERGENCY_NOTICE,
  NURSE_PATH,
  PATIENT_PATH,
  PLATFORM_ADMIN_PATH,
  PUBLIC_PATH,
} from "../src/utils/constant";
import { signIn } from "./auth";

const OPEN_ROUTES = [PUBLIC_PATH, NURSE_PATH, DOCTOR_PATH, CLINIC_ADMIN_PATH, PLATFORM_ADMIN_PATH].flatMap(
  (group) => Object.values(group),
);
const PATIENT_ROUTES = Object.values(PATIENT_PATH);
const WITHOUT_NAV = [
  PATIENT_PATH.CONSENT,
  PATIENT_PATH.DETAILS,
  PATIENT_PATH.HEALTH,
  PATIENT_PATH.WATCH,
  PATIENT_PATH.CALL_NOW,
];

async function expectRenders(page: Page, route: string) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const response = await page.goto(route);

  expect(response?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(route);
  await expect(page.locator("h1").first()).toBeVisible();
  expect(errors).toEqual([]);
}

test.describe("smoke: every open screen renders", () => {
  for (const route of OPEN_ROUTES) {
    test(`${route} renders without errors`, async ({ page }) => expectRenders(page, route));
  }
});

test("patient pages need a sign-in", async ({ page }) => {
  await page.goto(PATIENT_PATH.PROFILE);
  await expect(page).toHaveURL(PUBLIC_PATH.LOGIN);
});

test.describe("smoke: signed-in patient screens", () => {
  test.describe.configure({ mode: "serial" });
  let session: Awaited<ReturnType<import("@playwright/test").BrowserContext["storageState"]>>;

  test.beforeAll(async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ baseURL });
    await signIn(context.request);
    session = await context.storageState();
    await context.close();
  });

  test.beforeEach(async ({ context }) => context.addCookies(session.cookies));

  for (const route of PATIENT_ROUTES) {
    test(`${route} renders with the emergency notice`, async ({ page }) => {
      await expectRenders(page, route);
      if (route !== PATIENT_PATH.CALL_NOW) await expect(page.getByText(EMERGENCY_NOTICE).first()).toBeVisible();
      // The main screens have the navigation; setup and "call now" do not.
      const nav = page.getByRole("navigation", { name: "Main" });
      await expect(nav).toHaveCount(WITHOUT_NAV.includes(route) ? 0 : 1);
    });
  }
});
