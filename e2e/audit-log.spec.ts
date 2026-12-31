import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { AUDIT_API, AUDIT_PAGE_SIZE, CLINIC_ADMIN_PATH, STAFF_PATIENT_API } from "../src/utils/constant";
import type { AuditData } from "../src/types/audit-type";
import { savedStaff, signInStaff, withDatabase } from "./auth";

test.describe.configure({ mode: "serial" });

/** A seeded patient of the test nurse's care team. */
const CODE = "P-0036";

const as = (baseURL: string, name: string) =>
  request.newContext({ baseURL, storageState: { cookies: savedStaff(name).cookies, origins: [] } });
const read = async (api: APIRequestContext, params: Record<string, string> = {}) =>
  (await (await api.get(AUDIT_API.LIST, { params })).json()).data as AuditData;
const patient = () =>
  withDatabase(async (sql) => {
    const [row] = await sql`SELECT id, full_name FROM rpm_patients WHERE code = ${CODE}`;
    return { id: row.id as string, name: row.full_name as string };
  });

test("only a clinic admin reads the audit log", async ({ baseURL, request: anonymous }) => {
  expect((await anonymous.get(AUDIT_API.LIST)).status()).toBe(401);
  for (const name of ["nurse", "doctor", "platform-admin"]) {
    const api = await as(baseURL!, name);
    expect((await api.get(AUDIT_API.LIST)).status()).toBe(403);
    await api.dispose();
  }
});

test("a search gives every entry of one patient code, newest first, and nothing clinical", async ({ baseURL }) => {
  const { id, name } = await patient();
  const nurse = await as(baseURL!, "nurse");
  expect((await nurse.get(STAFF_PATIENT_API.detail(id))).status()).toBe(200);
  const admin = await as(baseURL!, "clinic-admin");

  // Typed in lower case, with spaces.
  const found = await read(admin, { code: ` ${CODE.toLowerCase()} ` });
  expect(found.code).toBe(CODE);
  expect(found.entries[0]).toMatchObject({ who: "Test Nurse · Nurse", what: "Opened patient page", patientCode: CODE });
  expect(found.entries.every((entry) => entry.patientCode === CODE)).toBe(true);
  expect(JSON.stringify(found)).not.toContain(name);

  const [{ total }] = await withDatabase(
    (sql) => sql`SELECT count(*)::int AS total FROM rpm_audit_log WHERE patient_code = ${CODE}`,
  );
  let { hasOlder } = found;
  const seen = found.entries.map((entry) => entry.id);
  for (let page = 2; hasOlder; page++) {
    const next = await read(admin, { code: CODE, page: String(page) });
    seen.push(...next.entries.map((entry) => entry.id));
    hasOlder = next.hasOlder;
  }
  expect(new Set(seen).size).toBe(total);

  const all = await read(admin);
  expect(all.entries).toHaveLength(AUDIT_PAGE_SIZE);
  expect(all.hasOlder).toBe(true);
  // Colleagues are named, not shown as ids, and times are readable.
  expect(all.entries.map((entry) => entry.what).join(" ")).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-|\dT\d\d:/);

  expect((await read(admin, { code: "P-999999" })).entries).toEqual([]);
  expect((await read(admin, { page: "999999" })).entries).toEqual([]);
  for (const query of ["code=Meena", "code=P-0036,P-0037", "page=0", "page=-1"]) {
    expect((await admin.get(`${AUDIT_API.LIST}?${query}`)).status()).toBe(400);
  }
  await Promise.all([nurse.dispose(), admin.dispose()]);
});

test("the clinic admin searches the log on the screen", async ({ page }) => {
  await signInStaff(page, "clinic-admin");
  await page.goto(CLINIC_ADMIN_PATH.ACCESS);
  await expect(page.getByText("Sample data")).toHaveCount(0);
  await expect(page.getByText("comes before the pilot")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Audit log · all activity" })).toBeVisible();

  const search = page.getByRole("button", { name: "Search" });
  await search.click();
  await expect(page.getByText("Patient code is required")).toBeVisible();
  await page.getByLabel("Patient code").fill("42");
  await expect(page.getByText("Patient code must look like P-0042")).toBeVisible();

  await page.getByLabel("Patient code").fill(CODE.toLowerCase());
  await search.click();
  await expect(page.getByRole("heading", { name: `Audit log · ${CODE}` })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Opened patient page" }).first()).toContainText(CODE);

  await page.getByLabel("Patient code").fill("P-999999");
  await search.click();
  await expect(page.getByRole("heading", { name: "Audit log · P-999999" })).toBeVisible();
  await expect(page.getByText("No data found")).toBeVisible();

  await page.getByRole("button", { name: "Show all" }).click();
  await expect(page.getByRole("heading", { name: "Audit log · all activity" })).toBeVisible();
  await expect(page.getByLabel("Patient code")).toHaveValue("");
  await page.getByRole("button", { name: "Older" }).click();
  await expect(page.getByText("Page 2")).toBeVisible();
});
