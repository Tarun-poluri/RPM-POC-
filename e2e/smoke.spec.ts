import { expect, test } from "@playwright/test";
import {
  CLINIC_ADMIN_PATH,
  DOCTOR_PATH,
  EMERGENCY_NOTICE,
  NURSE_PATH,
  PATIENT_PATH,
  PLATFORM_ADMIN_PATH,
  PUBLIC_PATH,
} from "../src/utils/constant";

const ROUTES = [
  PUBLIC_PATH,
  PATIENT_PATH,
  NURSE_PATH,
  DOCTOR_PATH,
  CLINIC_ADMIN_PATH,
  PLATFORM_ADMIN_PATH,
].flatMap((group) => Object.values(group));

test.describe("smoke: every screen renders", () => {
  for (const route of ROUTES) {
    test(`${route} renders without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });

      const response = await page.goto(route);

      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator("h1").first()).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});

test.describe("smoke: patient safety", () => {
  const patientRoutes = Object.values(PATIENT_PATH).filter((route) => route !== PATIENT_PATH.CALL_NOW);

  for (const route of patientRoutes) {
    test(`${route} shows the emergency notice`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByText(EMERGENCY_NOTICE).first()).toBeVisible();
    });
  }
});
