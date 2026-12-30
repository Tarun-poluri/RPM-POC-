# Patient module on Supabase: step by step

Follows PRD v0.3. Stack rules are from `CLAUDE.md`: Supabase (Mumbai), Drizzle for schema and seed, the Supabase
client for signed-in requests so row-level security (RLS) applies, `rpm_` prefix, invented data only.

## How every feature is built

The browser never calls Supabase. Each feature has four layers:

```
src/
  app/(private)/patient/**/page.tsx   server pages: get() the data, pass it as initialData
  app/api/patient/**/route.ts         endpoints
  server/                             business logic (Supabase client of the signed-in user)
  store/
    server-api-action/server-apis.ts  server-only get(), used by pages
    server-api-action/client-apis.ts  get/post/put/patch/deleteApi, used by actions
    actions/<feature>-action.ts       one thunk per operation: try, call the API, dispatch, catch
    reducers/<feature>-reducer.ts     data only
    store.ts
  utils/axios-config/                 axios instance and interceptors (success, server error, client error)
  utils/proxy-services.ts             session refresh used by proxy.ts
  db/index.ts, schema.ts, seed.ts     Drizzle: connection for scripts, tables and RLS policies
  supabase/migrations/                generated and hand-written SQL
```

A read goes `page → get() → endpoint → service`. A write goes
`component → action → client-apis → endpoint → service`, then the reducer.

Errors: services and validation throw `AppError`, and every endpoint is wrapped in `withErrorHandler`. In the
browser, `client-error-handler` shows the failure as a toast and the component toasts success. A failed page
read shows `patient/error.tsx`.

Components and pages use `export default function`. A component reads the store with `useAppSelector`, dispatches
with `useAppDispatch`, and keeps `isLoading` and `errorMessage` in `useState` around a `try`/`catch`/`finally`.
Prop types live in `src/types/components/`, not in the component files.

Policies are declared with `pgPolicy` in `schema.ts` (`npm run db:generate`, then `db:migrate`). Grants,
functions and the `private` schema are not covered by Drizzle, so they go in custom migrations.

Environment values are declared in `next.config.ts` (`env`) and read through `src/utils/config.ts`. Only public
values go there. `NEXT_PUBLIC_APP_URL` must be the address the app runs on, because server pages call it.

The `supabase.from(...)`, `auth` and `rpc(...)` calls named in the steps below belong **only** in services.

Built endpoints (all under `/api/patient`):

| Step | Endpoints |
|---|---|
| 1 | `POST auth/send-code`, `auth/verify-code`, `auth/sign-out` |
| 2 | `POST consents` |
| 3 | `PUT details` (includes the family member), `PUT reminder` |
| 4 | `PUT health`, `POST medicines` |
| 5 | `PUT watch`, `POST setup` |
| 6 | `POST checkins`, `GET checkins/latest` |
| 7 | `GET home`, `GET progress` |
| 2 to 8 | `GET profile` |

Not built: data deletion requests and consent withdrawal (step 8).

## Order of work

| Step | Module | Screens | Tables |
|---|---|---|---|
| 0 | Project setup | none | none |
| 1 | Sign-up and sign-in | `/signup`, `/login` | `care_teams`, `patients` |
| 2 | Consent | `/patient/consent`, `/patient/consent-notice` | `consents` |
| 3 | Your details | `/patient/details` | `family_members` |
| 4 | Your health | `/patient/health` | `health_profiles`, `medicines` |
| 5 | Garmin watch | `/patient/watch`, `/patient/link-watch` | `watch_links` |
| 6 | Check-in | `/patient/check-in`, `saved`, `call-now` | `checkins` |
| 7 | Home and progress | `/patient/home`, `progress` | `watch_daily` |
| 8 | Profile | `/patient/profile` | `data_requests` |
| 9 | Route guard and clean-up | all | none |

Finish and test each step before starting the next.

---

## Step 0. Project setup

### 0.1 Create the project (Supabase dashboard)
1. New project, region **Mumbai (ap-south-1)**, used only for this POC. Save the database password.
2. **Authentication → Sign In / Providers → Phone:** enable it and pick an SMS provider. Placeholder
   credentials are enough for test numbers.
3. In **Test Phone Numbers and OTPs** add pairs such as `919000000001=123456`: country code, no `+`, no spaces.
   Set **Test OTPs Valid Until** (required). Use invented numbers only.
4. **Data API settings:** turn off *Automatically expose new tables*. Each migration below grants access itself.

### 0.2 Connect the repo
```bash
git switch -c adlc/build dev        # project rule: never commit to dev or main
npm i drizzle-orm postgres dotenv @supabase/supabase-js @supabase/ssr simple-react-validator
npm i -D drizzle-kit tsx @types/simple-react-validator
copy .env.local.example .env.local  # fill in; never commit or paste into chat
```
`DATABASE_URL` is the **session** or direct connection string, not the transaction pooler.
`SUPABASE_SERVICE_ROLE_KEY` is for seed and server jobs only.

### 0.3 Drizzle
Add `export const APP_PREFIX = "rpm";` to `src/utils/constant.ts`.

`drizzle.config.ts`
```ts
import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL! },
  tablesFilter: ["rpm_*"],
  migrations: { table: "rpm_migrations" },
});
```
Add to `package.json` scripts:
```json
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:seed": "tsx src/db/seed.ts"
```

Every step then follows the same loop:
1. Add tables to `src/db/schema.ts`, then `npm run db:generate`.
2. `npx drizzle-kit generate --custom --name=<step>_rls` and write grants, RLS and functions in that SQL file.
3. Read both SQL files, then `npm run db:migrate`.
4. Add the service in `src/server/patient/`, the endpoint, the action, then wire the screen and test.

### 0.4 Supabase client
One server-only client, `src/server/supabase.ts`, using `await cookies()` from `next/headers` and `httpOnly`
session cookies. There is no browser client. Session refresh for pages is added in step 9.

---

## Step 1. Sign-up and sign-in

The nurse creates the patient record; the patient signs up with that mobile number (BR-101). The nurse module
is not built yet, so **seed** the patients.

### Schema
```ts
import { date, pgEnum, pgTableCreator, text, time, timestamp, uuid } from "drizzle-orm/pg-core";
import { APP_PREFIX } from "../utils/constant";

const table = pgTableCreator((name) => `${APP_PREFIX}_${name}`);
export const gender = pgEnum(`${APP_PREFIX}_gender`, ["female", "male", "other", "undisclosed"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const careTeams = table("care_teams", { id: id(), name: text("name").notNull(), createdAt: createdAt() });

export const patients = table("patients", {
  id: id(),
  authUserId: uuid("auth_user_id").unique(),          // empty until sign-up
  careTeamId: uuid("care_team_id").notNull().references(() => careTeams.id),
  code: text("code").notNull().unique(),              // P-0036
  phone: text("phone").notNull().unique(),            // 919000000001, same format as auth.users
  fullName: text("full_name").notNull(),
  dateOfBirth: date("date_of_birth"),
  gender: gender("gender"),
  city: text("city"),
  email: text("email"),
  reminderTime: time("reminder_time").notNull().default("09:00"),
  setupCompletedAt: timestamp("setup_completed_at", { withTimezone: true }),
  createdAt: createdAt(),
});
```

### Grants, RLS and functions
```sql
create schema if not exists private;
grant usage on schema private to authenticated;

-- The signed-in patient's own row id. Every later policy uses it.
create function private.my_patient_id() returns uuid
language sql stable security definer set search_path = '' as
$$ select id from public.rpm_patients where auth_user_id = (select auth.uid()) $$;
revoke execute on function private.my_patient_id() from public;
grant execute on function private.my_patient_id() to authenticated;

alter table public.rpm_care_teams enable row level security;
alter table public.rpm_patients enable row level security;

grant select on public.rpm_patients, public.rpm_care_teams to authenticated;
-- Column grant: a patient can never change code, phone, care team or account link.
grant update (full_name, date_of_birth, gender, city, email, reminder_time)
  on public.rpm_patients to authenticated;

create policy patient_read_own on public.rpm_patients for select to authenticated
  using (auth_user_id = (select auth.uid()));
create policy patient_update_own on public.rpm_patients for update to authenticated
  using (auth_user_id = (select auth.uid())) with check (auth_user_id = (select auth.uid()));
create policy patient_read_team on public.rpm_care_teams for select to authenticated
  using (id = (select care_team_id from public.rpm_patients where auth_user_id = (select auth.uid())));

-- Joins the new login to the record the nurse created. Returns null for an unknown number.
create function public.rpm_link_patient() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_phone text; v_id uuid;
begin
  select phone into v_phone from auth.users
   where id = (select auth.uid()) and phone_confirmed_at is not null;
  update public.rpm_patients set auth_user_id = (select auth.uid())
   where phone = v_phone and (auth_user_id is null or auth_user_id = (select auth.uid()))
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.rpm_link_patient() from public, anon;
grant execute on function public.rpm_link_patient() to authenticated;
```

### API
| Action | Call |
|---|---|
| Send code (sign up) | `auth.signInWithOtp({ phone })` |
| Send code (sign in) | `auth.signInWithOtp({ phone, options: { shouldCreateUser: false } })` |
| Check code | `auth.verifyOtp({ phone, token, type: "sms" })` |
| After sign-up | `rpc("rpm_link_patient")`; if null, sign out and say "Ask your nurse" |
| Sign out | `auth.signOut()` |

Sign-up goes to Consent. Sign-in goes to Home, or back into setup if `setup_completed_at` is empty.

### UI
`phone-code-screen.tsx` is a client component with two states (number, then code), validated with
`simple-react-validator`. Remove the prefilled number and code. Send the number as `+91XXXXXXXXXX`.

### Test
Seeded number signs up; unknown number is refused; sign-in never shows consent.

---

## Step 2. Consent (asked once, BR-102)

```ts
export const consentKind = pgEnum(`${APP_PREFIX}_consent_kind`, ["monitoring", "care_team_sharing"]);

export const consents = table("consents", {
  id: id(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  kind: consentKind("kind").notNull(),
  noticeVersion: text("notice_version").notNull(),
  givenAt: timestamp("given_at", { withTimezone: true }).notNull().defaultNow(),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
});
```
```sql
alter table public.rpm_consents enable row level security;
grant select, insert on public.rpm_consents to authenticated;  -- no update or delete: it is a record
create policy consent_read on public.rpm_consents for select to authenticated
  using (patient_id = (select private.my_patient_id()));
create policy consent_give on public.rpm_consents for insert to authenticated
  with check (patient_id = (select private.my_patient_id()) and withdrawn_at is null);

create function private.has_consent() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(distinct kind) = 2 from public.rpm_consents
   where patient_id = private.my_patient_id() and withdrawn_at is null $$;
revoke execute on function private.has_consent() from public;
grant execute on function private.has_consent() to authenticated;

-- BR-99: no details before consent.
alter policy patient_update_own on public.rpm_patients
  with check (auth_user_id = (select auth.uid()) and (select private.has_consent()));
```
**API:** insert two rows on "Agree and continue"; select them for Profile dates.
**UI:** both boxes start **unticked**, and the button stays disabled until both are ticked.
**Test:** updating details without consent fails.

---

## Step 3. Your details

```ts
export const familyMembers = table("family_members", {
  id: id(),
  patientId: uuid("patient_id").notNull().unique().references(() => patients.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  relationship: text("relationship").notNull(),
  phone: text("phone").notNull(),
});
```
```sql
alter table public.rpm_family_members enable row level security;
grant select, insert, update, delete on public.rpm_family_members to authenticated;
create policy family_own on public.rpm_family_members for all to authenticated
  using (patient_id = (select private.my_patient_id()))
  with check (patient_id = (select private.my_patient_id()) and (select private.has_consent()));
```
**API:** `select` the patient row; `update` it; `upsert` family member on `patient_id`.
**Test:** reload keeps the values; a second patient cannot read them.

---

## Step 4. Your health

```ts
export const healthProfiles = table("health_profiles", {
  patientId: uuid("patient_id").primaryKey().references(() => patients.id, { onDelete: "cascade" }),
  breathlessness: smallint("breathlessness").notNull(),   // 0 to 4, the five options in order
  conditions: text("conditions").array().notNull().default([]),
  oxygen: text("oxygen").notNull(),                       // no | some_hours | most_of_day
  smoking: text("smoking").notNull(),                     // never | stopped | current
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const medicines = table("medicines", {
  id: id(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  schedule: text("schedule").notNull(),
  createdAt: createdAt(),
});
```
RLS: the same policy shape as `family_own` for both tables. Grant `select, insert, update` on
`health_profiles` and `select, insert` on `medicines`.
**API:** `upsert` health profile; `select` and `insert` medicines.

---

## Step 5. Garmin watch (BR-103)

```ts
export const watchLinks = table("watch_links", {
  patientId: uuid("patient_id").primaryKey().references(() => patients.id, { onDelete: "cascade" }),
  linked: boolean("linked").notNull().default(false),
  linkedAt: timestamp("linked_at", { withTimezone: true }),
  unlinkedAt: timestamp("unlinked_at", { withTimezone: true }),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
});
```
Patients only read this table. Changes go through a function, so the sync time cannot be faked.
```sql
alter table public.rpm_watch_links enable row level security;
grant select on public.rpm_watch_links to authenticated;
create policy watch_read on public.rpm_watch_links for select to authenticated
  using (patient_id = (select private.my_patient_id()));

create function public.rpm_set_watch_link(p_linked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.my_patient_id();
begin
  if v_id is null or (p_linked and not private.has_consent()) then
    raise exception 'not allowed';
  end if;
  insert into public.rpm_watch_links as w (patient_id, linked, linked_at)
  values (v_id, p_linked, case when p_linked then now() end)
  on conflict (patient_id) do update set linked = p_linked,
    linked_at = case when p_linked then now() else w.linked_at end,
    unlinked_at = case when p_linked then w.unlinked_at else now() end;
end $$;
revoke execute on function public.rpm_set_watch_link(boolean) from public, anon;
grant execute on function public.rpm_set_watch_link(boolean) to authenticated;

-- "Finish setup": only when consent and health details exist.
create function public.rpm_complete_setup() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_consent() or not exists (
    select 1 from public.rpm_health_profiles where patient_id = private.my_patient_id()) then
    raise exception 'setup incomplete';
  end if;
  update public.rpm_patients set setup_completed_at = coalesce(setup_completed_at, now())
   where id = private.my_patient_id();
end $$;
revoke execute on function public.rpm_complete_setup() from public, anon;
grant execute on function public.rpm_complete_setup() to authenticated;
```
**API:** `rpc("rpm_set_watch_link", { p_linked })`, `rpc("rpm_complete_setup")`.
**UI:** the watch status comes from this data.

This still **simulates** Garmin. The real link is a later Edge Function that gets ROOK's authorisation URL,
with the webhook setting `linked`. At that point, remove `p_linked = true` from the patient's function.
Whether setup needs a linked watch is open (OQ-36).

---

## Step 6. Daily check-in

```ts
export const breathing = pgEnum(`${APP_PREFIX}_breathing`, ["same", "worse", "much_worse"]);

export const checkins = table("checkins", {
  id: id(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  breathing: breathing("breathing").notNull(),
  phlegmChanged: boolean("phlegm_changed").notNull(),
  inhalerMore: boolean("inhaler_more").notNull(),
  fever: boolean("fever").notNull(),
  spo2: smallint("spo2"),
  byFamily: boolean("by_family").notNull().default(false),
  note: text("note"),
  createdAt: createdAt(),
}, (t) => [index().on(t.patientId, t.createdAt)]);
```
```sql
alter table public.rpm_checkins enable row level security;
alter table public.rpm_checkins add constraint rpm_checkins_spo2 check (spo2 between 50 and 100);
grant select, insert on public.rpm_checkins to authenticated;  -- editing is open (OQ-18)
create policy checkin_read on public.rpm_checkins for select to authenticated
  using (patient_id = (select private.my_patient_id()));
create policy checkin_add on public.rpm_checkins for insert to authenticated
  with check (patient_id = (select private.my_patient_id()) and (select private.has_consent()));
```
The SpO2 range is a typing check only, not a clinical limit (OQ-17).

**API:** `insert(...).select().single()`, then `saved` shows that row. "Much worse" goes to `call-now`.
Opening the Urgent alert belongs to the alert engine, which is not part of this module. Until it exists,
`call-now` must **not** say the care team has been told.
**Test:** the row appears on Saved, Home and Progress; SpO2 of 200 is rejected.

---

## Step 7. Home and My progress

```ts
export const watchDaily = table("watch_daily", {
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  restingHr: smallint("resting_hr"),
  spo2Overnight: smallint("spo2_overnight"),
  breathingRate: smallint("breathing_rate"),
  sleepMinutes: smallint("sleep_minutes"),
  steps: integer("steps"),
}, (t) => [primaryKey({ columns: [t.patientId, t.day] })]);
```
RLS: patients `select` their own rows only. Rows are written by the seed now and by ROOK later.

**API**
- Home: today's check-in, the watch link, and the last 7 days of check-ins and `watch_daily`.
- Progress: the last 14 days of both.

Group days in `Asia/Kolkata`. "Usual range" needs the baseline engine; until then seed it for demo patients
or show "Not enough data yet" (OQ-35). Remove the matching `mock-data` imports.

---

## Step 8. Profile

- Reuses the reads from steps 2 to 5; `update` reminder time.
- **Sign out:** `auth.signOut()`.
- **Withdraw consent** and **Ask to delete my data** need a fresh code (BR-75). Send and verify a new code,
  then call a function that checks the sign-in is recent, sets `withdrawn_at`, or adds a `data_requests`
  row (`patient_id`, `kind`, `created_at`, `done_at`). What happens to data afterwards is open (OQ-21).

---

## Step 9. Route guard and clean-up

1. `src/proxy.ts`: call the session refresh, send signed-out users on `/patient/*` to `/login`, and widen the
   matcher (today it is only `/`). Next 16 calls this file `proxy.ts`; check `node_modules/next/dist/docs/` first.
2. A patient with `setup_completed_at` set sees the details and health pages as edit pages, without step numbers.
3. Sessions last 30 days (BR-74): set this in Authentication → Sessions, if your plan offers it.
4. Delete unused patient mock data and the template Axios/GraphQL auth code once nothing imports it.
5. Update `e2e/`: patient pages now need a signed-in test patient.

## Before calling it done
- [ ] Patient A cannot read or change any of patient B's rows (automated test, every table).
- [ ] A signed-out request returns nothing.
- [ ] Nothing health-related can be saved without both consents.
- [ ] Supabase **Security Advisor** shows no RLS warnings.
- [ ] `.env.local` is untracked and no key is in a staged file.
- [ ] Test phone numbers are removed before any real use.

## Not covered here
Nurse, doctor and admin modules (including their RLS policies on these tables), the alert engine, the audit
log, real WhatsApp/SMS delivery (Send SMS hook to MSG91 or Gupshup, needs DLT) and the real ROOK link.
`/adlc-run` stage 03 builds the database for **all** modules; if you run it later, give it this guide so the
two don't create conflicting tables.

## Sign-up for a number that already has an account

Sign-up is refused with 409 and no code is sent. `rpm_is_signed_up` (migration 0005) answers yes or no and is open to signed-out callers, so anyone can find out whether a given number has signed up to this clinic's app. Before real patients, decide whether that is acceptable, or limit how often it can be asked.
