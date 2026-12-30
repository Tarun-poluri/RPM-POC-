import { createHmac } from "node:crypto";
import { expect, type APIRequestContext, type BrowserContext, type Cookie, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import postgres from "postgres";
import { PATIENT_API, STAFF_API } from "../src/utils/constant";

config({ path: ".env.local", quiet: true });

/** Supabase test number with a fixed code, seeded by `npm run db:seed`. No message is sent. */
export const PATIENT = { mobile: "+919000000001", code: "123456" };

/** Signs in through the endpoints, keeping the session cookies in `request`. */
export async function signIn(request: APIRequestContext, patient = PATIENT) {
  let mode = "signup";
  const send = async () => {
    const res = await request.post(PATIENT_API.SEND_CODE, { data: { ...patient, mode } });
    if (res.status() === 409) {
      mode = "signin";
    }
    return res;
  };
  // Auth makes a number wait a few seconds between codes.
  await expect.poll(async () => (await send()).status(), { timeout: 90_000, intervals: [6000] }).toBe(200);
  const verify = await request.post(PATIENT_API.VERIFY_CODE, { data: patient });
  expect(verify.status()).toBe(200);
}

/**
 * Test-only staff accounts, seeded by `npm run db:seed`. The demo accounts people sign in with
 * are never used, so their authenticators are left alone.
 */
export const staffEmail = (name: string) => `e2e-${name}@clinic.example`;

/** The six-digit code an authenticator app would show for `secret` (RFC 6238). */
export function totp(secret: string, step = timeStep()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret].map((char) => alphabet.indexOf(char).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac("sha1", key).update(counter).digest();
  const offset = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export const timeStep = () => Math.floor(Date.now() / 30_000);

export async function passwordStep(request: APIRequestContext, name: string) {
  const res = await request.post(STAFF_API.SIGN_IN, {
    data: { email: staffEmail(name), password: process.env.SEED_USER_PASSWORD },
  });
  expect(res.status()).toBe(200);
}

/** Sign-ins made once by `global-setup.ts`, because Supabase limits how often codes are checked. */
export type SavedStaff = { cookies: Cookie[]; secret?: string; step?: number };
export const staffKey = (name: string) => `E2E_STAFF_${name.replace(/-/g, "_").toUpperCase()}`;
export const savedStaff = (name: string): SavedStaff => JSON.parse(process.env[staffKey(name)]!);

/** Puts a test staff member's signed-in session, e.g. "nurse", into the page. */
export async function signInStaff(page: Page, name: string) {
  await page.context().addCookies(savedStaff(name).cookies);
}

/** Supabase keeps the tokens in one cookie, or several numbered ones, as "base64-" + JSON. */
export function sessionFrom(all: Cookie[]) {
  const cookies = all
    .filter((cookie) => cookie.name.includes("-auth-token"))
    .sort((a, b) => a.name.localeCompare(b.name));
  const value = cookies.map((cookie) => cookie.value).join("").replace("base64-", "");
  return { cookies, session: JSON.parse(Buffer.from(value, "base64url").toString()) };
}

export const readSession = async (context: BrowserContext) => sessionFrom(await context.cookies());

const supabaseClient = (key: string, token?: string) =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(token && { global: { headers: { Authorization: `Bearer ${token}` } } }),
  });

/** Talks to the database directly, as anyone holding this session could. */
export const dataClient = (cookies: Cookie[]) =>
  supabaseClient(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, sessionFrom(cookies).session.access_token);
export const anonClient = () => supabaseClient(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
/** Supabase's admin API, to reset the test accounts' authenticators. */
export const adminClient = () => supabaseClient(process.env.SUPABASE_SERVICE_ROLE_KEY!);

/** A direct database connection that skips row-level security. For arranging tests only. */
export async function withDatabase<T>(run: (sql: postgres.Sql) => Promise<T>) {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false, ssl: "require" });
  try {
    return await run(sql);
  } finally {
    await sql.end();
  }
}
