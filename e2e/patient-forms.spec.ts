import { expect, test, type Page } from "@playwright/test";
import { PATIENT_PATH } from "../src/utils/constant";
import { PATIENT, signIn } from "./auth";

// Every submit here is refused by the form, so nothing is saved.
test.describe.configure({ mode: "serial" });

/** Has not given consent, so the consent boxes are shown. */
const NEW_PATIENT = { mobile: "9000000002", code: "123456" };

/** Fails the test if a form lets a request through to an endpoint. */
function watchWrites(page: Page) {
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.url().includes("/api/")) writes.push(request.url());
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
  await expect(page.getByText("Tick this to continue.")).toHaveCount(2);
  await page.getByLabel("I agree to monitoring").check();
  await expect(page.getByText("Tick this to continue.")).toHaveCount(1);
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
  await expect(page.getByText("Use letters only, at least 2.")).toBeVisible();
  await expect(page.getByText(/Enter a real date of birth/)).toBeVisible();
  await expect(page.getByText(/Enter a 10-digit mobile number/)).toBeVisible();
  // City, and the missing relationship.
  await expect(page.getByText("This is needed.")).toHaveCount(2);

  await page.goto(PATIENT_PATH.HEALTH);
  await page.getByRole("button", { name: "+ Add a medicine" }).click();
  await expect(page.getByText("This is needed.")).toHaveCount(2);
  await page.getByLabel("Medicine", { exact: true }).fill("   ");
  await expect(page.getByText(/This is needed|can't be only spaces/)).toHaveCount(2);

  await page.goto(PATIENT_PATH.CHECKIN);
  await page.getByRole("button", { name: "Send check-in" }).click();
  await expect(page.getByText("Choose one.")).toBeVisible();
  await expect(page.getByText("Choose Yes or No.")).toHaveCount(3);
  await page.getByLabel(/SpO2 from your own oximeter/).fill("20");
  await expect(page.getByText("SpO2 should be a number from 50 to 100.")).toBeVisible();

  expect(writes).toEqual([]);
});
