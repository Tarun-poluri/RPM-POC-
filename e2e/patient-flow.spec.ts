import { expect, test } from "@playwright/test";
import { PATIENT_PATH, PUBLIC_PATH } from "../src/utils/constant";
import { PATIENT, signIn } from "./auth";

test.describe.configure({ mode: "serial" });

test("a wrong code is refused with a toast", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(PUBLIC_PATH.LOGIN);
  await page.getByLabel("Mobile number").fill(PATIENT.mobile.slice(3));
  // Auth makes a number wait between codes, and other tests sign in with this one.
  await expect(async () => {
    await page.getByRole("button", { name: "Send code" }).click();
    await expect(page.getByLabel("6-digit code")).toBeVisible({ timeout: 4000 });
  }).toPass({ timeout: 90_000, intervals: [6000] });
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  // Shown as a toast and on the form.
  await expect(page.getByText("That code is wrong or has expired.").first()).toBeVisible();
});

test("validation messages appear on submit and follow the typing", async ({ page }) => {
  await page.goto(PUBLIC_PATH.LOGIN);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByText("Mobile number is required")).toBeVisible();
  await page.getByLabel("Mobile number").fill("12");
  await expect(page.getByText("Mobile number is required")).toBeHidden();
  await expect(page.getByText(/Mobile number must be a valid number/)).toBeVisible();
  await page.getByLabel("Mobile number").fill(PATIENT.mobile.slice(3));
  await expect(page.getByText(/Mobile number (must be|is required)/)).toBeHidden();
});

test("patient completes setup, checks in and manages the watch", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page.request);

  await page.goto(PATIENT_PATH.CONSENT);
  const agree = page.getByRole("button", { name: "Agree and continue" });
  if (await agree.isVisible()) {
    await page.getByLabel("I agree to monitoring").check();
    await page.getByLabel("I agree to share with my care team").check();
    await agree.click();
  } else {
    await page.getByRole("link", { name: "Continue" }).click();
  }

  await expect(page).toHaveURL(PATIENT_PATH.DETAILS);
  await page.getByLabel("Gender").selectOption("Female");
  await page.getByLabel("City or town").fill("Chennai");
  await page.getByRole("button", { name: /^(Continue|Save)$/ }).click();
  await expect(page.getByText("Your details are saved.")).toBeVisible();

  await page.goto(PATIENT_PATH.HEALTH);
  await page.getByLabel("I walk slower than people my age").check();
  await page.getByLabel("None of these").check();
  await page.getByRole("group", { name: "Oxygen at home?" }).getByLabel("No").check();
  await page.getByLabel("Never").check();
  await page.getByRole("button", { name: /^(Continue|Save)$/ }).click();
  await expect(page.getByText("Your health answers are saved.")).toBeVisible();

  await page.goto(PATIENT_PATH.WATCH);
  const connect = page.getByRole("button", { name: "Connect Garmin", exact: true });
  if (await connect.isVisible()) {
    await connect.click();
  }
  await expect(page.getByText("Watch linked.")).toBeVisible();
  await page.getByRole("button", { name: "Finish setup" }).click();
  // The next page is rendered on the server first, which is slow on a first dev compile.
  await expect(page).toHaveURL(PATIENT_PATH.HOME, { timeout: 30_000 });

  await page.goto(PATIENT_PATH.CHECKIN);
  await page.getByRole("button", { name: "Disconnect Garmin" }).click();
  await page.getByRole("button", { name: "Yes, disconnect" }).click();
  await expect(page.getByText("Garmin watch not connected")).toBeVisible();
  await page.getByLabel("Same as usual").check();
  for (const no of await page.getByLabel("No", { exact: true }).all()) {
    await no.check();
  }
  await page.getByRole("button", { name: "Send check-in" }).click();
  await expect(page).toHaveURL(PATIENT_PATH.SAVED);
  await expect(page.getByText("Same as usual")).toBeVisible();

  // Saved to the database, so it survives a reload.
  await page.goto(PATIENT_PATH.HOME);
  await expect(page.getByText("Done", { exact: true })).toBeVisible();
  await expect(page.getByText("Garmin watch not connected")).toBeVisible();
});
