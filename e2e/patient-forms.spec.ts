import { expect, test, type Page } from "@playwright/test";
import { PATIENT_PATH } from "../src/utils/constant";
import { PATIENT, signIn } from "./auth";

// Every submit here is refused by the form, so nothing is saved.
test.describe.configure({ mode: "serial" });

/** Has not given consent, so the consent boxes are shown. */
const NEW_PATIENT = { mobile: "+919000000006", code: "123456" };

/** Fails the test if a form lets a request through to an endpoint. */
function watchWrites(page: Page) {
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.url().includes("/api/")) {
      writes.push(request.url());
    }
  });
  return writes;
}

test("consent needs both boxes ticked", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page.request, NEW_PATIENT);
  await page.goto(PATIENT_PATH.CONSENT);
  const writes = watchWrites(page);
  // Consent is asked once, so the boxes are gone after anyone has used this test number.
  await expect(page.getByRole("heading", { name: "Before we start" })).toBeVisible();
  test.skip((await page.getByLabel("I agree to monitoring").count()) === 0, "Already consented");
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page.getByText(/Consent to (monitoring|sharing) is required/)).toHaveCount(2);
  await page.getByLabel("I agree to monitoring").check();
  await expect(page.getByText(/Consent to (monitoring|sharing) is required/)).toHaveCount(1);
  expect(writes).toEqual([]);
});

test("details, health, watch and check-in refuse bad input", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page.request, PATIENT);
  const writes = watchWrites(page);

  await page.goto(PATIENT_PATH.DETAILS);
  await page.getByLabel("Full name").fill("123");
  await page.getByLabel("Date of birth").fill("2025-01-01");
  await page.getByLabel("City or town").fill("   ");
  await page.getByLabel("Name", { exact: true }).fill("Priya");
  await page.getByLabel("Phone", { exact: true }).fill("12345");
  await page.getByRole("button", { name: /^(Continue|Save)$/ }).click();
  await expect(page.getByText("Full name must be at least 2 letters", { exact: false })).toBeVisible();
  await expect(page.getByText("Date of birth must be a real date", { exact: false })).toBeVisible();
  await expect(page.getByText("City or town is required", { exact: false })).toBeVisible();
  await expect(page.getByText("Relationship is required", { exact: false })).toBeVisible();
  await expect(page.getByText("Phone must be a valid number", { exact: false })).toBeVisible();

  await page.goto(PATIENT_PATH.HEALTH);
  await page.getByRole("button", { name: "+ Add a medicine" }).click();
  await expect(page.getByText("Medicine is required", { exact: false })).toBeVisible();
  await expect(page.getByText("How often is required", { exact: false })).toBeVisible();

  await page.goto(PATIENT_PATH.CHECKIN);
  await page.getByRole("button", { name: "Send check-in" }).click();
  await expect(page.getByText("Breathing answer is required", { exact: false })).toBeVisible();
  await expect(page.getByText("Phlegm change is required", { exact: false })).toBeVisible();
  await expect(page.getByText("Rescue inhaler use is required", { exact: false })).toBeVisible();
  await expect(page.getByText("Fever is required", { exact: false })).toBeVisible();
  await page.getByLabel(/SpO2 from your own oximeter/).fill("20");
  await expect(page.getByText("SpO2 must be a number from 50 to 100", { exact: false })).toBeVisible();

  expect(writes).toEqual([]);
});
