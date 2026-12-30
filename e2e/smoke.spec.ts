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
import { signIn, signInStaff } from "./auth";

const OPEN_ROUTES = Object.values(PUBLIC_PATH);
const STAFF = [
  { name: "nurse", paths: NURSE_PATH },
  { name: "doctor", paths: DOCTOR_PATH },
  { name: "clinic-admin", paths: CLINIC_ADMIN_PATH },
  { name: "platform-admin", paths: PLATFORM_ADMIN_PATH },
];
const PATIENT_ROUTES = Object.values(PATIENT_PATH);
// This patient has finished setup, so only the emergency screen has no sidebar.
const WITHOUT_NAV = [PATIENT_PATH.CALL_NOW];

async function expectRenders(page: Page, route: string) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  const response = await page.goto(route);

  expect(response?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(route);
  await expect(page.locator("h1").first()).toBeVisible();
  expect(errors).toEqual([]);
}

test.describe("smoke: every open screen renders", () => {
  for (const route of OPEN_ROUTES) {
    test(`${route} renders without errors`, async ({ page }) => {
      // The code screen is shown to staff who have given their password.
      if (route === PUBLIC_PATH.STAFF_CODE) {
        await signInStaff(page, "code");
      }
      await expectRenders(page, route);
    });
  }
});

test("patient pages need a sign-in", async ({ page }) => {
  await page.goto(PATIENT_PATH.PROFILE);
  await expect(page).toHaveURL(`${PUBLIC_PATH.LOGIN}?redirect=${encodeURIComponent(PATIENT_PATH.PROFILE)}`);
});

test.describe("smoke: staff screens", () => {
  for (const { name, paths } of STAFF) {
    for (const route of Object.values(paths)) {
      test(`${route} renders with the sidebar`, async ({ page }) => {
        await signInStaff(page, name);
        await expectRenders(page, route);
        await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(1);
      });
    }
  }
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
      if (route !== PATIENT_PATH.CALL_NOW) {
        await expect(page.getByText(EMERGENCY_NOTICE).first()).toBeVisible();
      }
      // Every screen has the sidebar, except "call now".
      const nav = page.getByRole("navigation", { name: "Main" });
      await expect(nav).toHaveCount(WITHOUT_NAV.includes(route) ? 0 : 1);
    });
  }
});
