import { expect, test } from "@playwright/test";
import { PATIENT_PATH, PUBLIC_PATH } from "../src/utils/constant";

test("sign in skips consent and goes home", async ({ page }) => {
  await page.goto(PUBLIC_PATH.LOGIN);
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(PATIENT_PATH.HOME);
});

test("sign up starts with consent", async ({ page }) => {
  await page.goto(PUBLIC_PATH.SIGNUP);
  await page.getByRole("link", { name: "Sign up" }).click();
  await expect(page).toHaveURL(PATIENT_PATH.CONSENT);
});

test("patient connects and disconnects Garmin", async ({ page }) => {
  await page.goto(PATIENT_PATH.CHECKIN);
  await page.getByRole("link", { name: "Connect Garmin" }).click();
  await page.getByRole("button", { name: "Connect Garmin" }).click();
  await page.getByRole("link", { name: "Go to check-in" }).click();
  await page.getByRole("button", { name: "Disconnect Garmin" }).click();
  await expect(page.getByText("Garmin watch not connected")).toBeVisible();
});
