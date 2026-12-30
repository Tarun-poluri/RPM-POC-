import { expect, test, type Page } from "@playwright/test";
import { CLINIC_ADMIN_PATH, DOCTOR_PATH, NURSE_PATH, PATIENT_PATH, PLATFORM_ADMIN_PATH, PUBLIC_PATH } from "../src/utils/constant";
import { signIn, signInStaff } from "./auth";

/** Small phone, large phone, tablet, small laptop, desktop. */
const WIDTHS = [360, 414, 768, 1024, 1440];

const MODULES = [
  { name: "public", paths: PUBLIC_PATH },
  { name: "patient", paths: PATIENT_PATH },
  { name: "nurse", paths: NURSE_PATH },
  { name: "doctor", paths: DOCTOR_PATH },
  { name: "clinic-admin", paths: CLINIC_ADMIN_PATH },
  { name: "platform-admin", paths: PLATFORM_ADMIN_PATH },
];

/** Elements sticking out past the screen. Anything inside its own scrolling box is fine. */
const overflowing = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrolls = (element: Element | null): boolean =>
      !!element &&
      element !== document.body &&
      (["auto", "scroll", "hidden"].includes(getComputedStyle(element).overflowX) || scrolls(element.parentElement));
    return [...document.querySelectorAll("body *:not(nextjs-portal, nextjs-portal *, .sr-only)")]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.width > 1 && box.right > width + 1 && !scrolls(element.parentElement);
      })
      .slice(0, 3)
      .map((element) => `<${element.tagName.toLowerCase()} class="${element.getAttribute("class")?.slice(0, 90)}">`);
  });

for (const { name, paths } of MODULES) {
  test(`${name} screens fit every width`, async ({ page }) => {
    test.setTimeout(180_000);
    if (name === "patient") {
      await signIn(page.request);
    } else if (name !== "public") {
      await signInStaff(page, name);
    }

    const problems: string[] = [];
    for (const path of Object.values(paths)) {
      // The code screen is shown to staff who have given their password.
      if (path === PUBLIC_PATH.STAFF_CODE) {
        await signInStaff(page, "code");
      }
      await page.goto(path);
      await expect(page).toHaveURL(path);
      await expect(page.locator("h1").first()).toBeVisible();
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        const found = await overflowing(page);
        const sideways = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        if (sideways) {
          found.push("the page scrolls sideways");
        }
        if (found.length) {
          problems.push(`${path} @${width}: ${found.join(" ")}`);
        }
      }
      if (path === PUBLIC_PATH.STAFF_CODE) {
        await page.context().clearCookies();
      }
    }
    expect(problems).toEqual([]);
  });
}
