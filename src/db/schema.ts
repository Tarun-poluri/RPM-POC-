import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgPolicy,
  pgTableCreator,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { APP_PREFIX } from "../utils/constant";

const table = pgTableCreator((name) => `${APP_PREFIX}_${name}`);
const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

// Reusable policy expressions. The `private` functions are created in a custom migration.
const signedInUser = sql`(SELECT auth.uid())`;
const myPatientId = sql`(SELECT private.my_patient_id())`;
const hasConsent = sql`(SELECT private.has_consent())`;

/** A patient reads only their own rows. */
const readOwn = (name: string, column: SQL) =>
  pgPolicy(name, { for: "select", to: "authenticated", using: column });
const own = (column: unknown) => sql`${column} = ${myPatientId}`;
/** Health data can only be written for oneself, and only after both consents. */
const ownWithConsent = (column: unknown) =>
  sql`${own(column)} AND ${hasConsent}`;

export const gender = pgEnum(`${APP_PREFIX}_gender`, [
  "female",
  "male",
  "other",
  "undisclosed",
]);

export const careTeams = table(
  "care_teams",
  {
    id: id(),
    name: text("name").notNull().unique(),
    clinicName: text("clinic_name"),
    clinicPhone: text("clinic_phone"),
    createdAt: createdAt(),
  },
  (t) => [
    pgPolicy("patient_read_team", {
      for: "select",
      to: "authenticated",
      using: sql`${t.id} IN (SELECT care_team_id FROM public.rpm_patients WHERE auth_user_id = ${signedInUser})`,
    }),
  ],
);

export const patients = table(
  "patients",
  {
    id: id(),
    /** Empty until the patient signs up. */
    authUserId: uuid("auth_user_id").unique(),
    careTeamId: uuid("care_team_id")
      .notNull()
      .references(() => careTeams.id),
    code: text("code").notNull().unique(),
    /** Country code and number without "+", the format Supabase Auth stores. */
    phone: text("phone").notNull().unique(),
    fullName: text("full_name").notNull(),
    dateOfBirth: date("date_of_birth"),
    gender: gender("gender"),
    city: text("city"),
    email: text("email"),
    reminderTime: time("reminder_time").notNull().default("09:00"),
    setupCompletedAt: timestamp("setup_completed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    readOwn("patient_read_own", sql`${t.authUserId} = ${signedInUser}`),
    pgPolicy("patient_update_own", {
      for: "update",
      to: "authenticated",
      using: sql`${t.authUserId} = ${signedInUser}`,
      withCheck: sql`${t.authUserId} = ${signedInUser} AND ${hasConsent}`,
    }),
  ],
);

const patientId = () =>
  uuid("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" });
const stamp = (name: string) => timestamp(name, { withTimezone: true });

export const consentKind = pgEnum(`${APP_PREFIX}_consent_kind`, [
  "monitoring",
  "care_team_sharing",
]);
export const breathing = pgEnum(`${APP_PREFIX}_breathing`, [
  "same",
  "worse",
  "much_worse",
]);

export const consents = table(
  "consents",
  {
    id: id(),
    patientId: patientId(),
    kind: consentKind("kind").notNull(),
    noticeVersion: text("notice_version").notNull(),
    givenAt: stamp("given_at").notNull().defaultNow(),
    withdrawnAt: stamp("withdrawn_at"),
  },
  (t) => [
    index().on(t.patientId),
    readOwn("consents_read_own", own(t.patientId)),
    pgPolicy("consents_give", {
      for: "insert",
      to: "authenticated",
      withCheck: sql`${own(t.patientId)} AND ${t.withdrawnAt} IS NULL`,
    }),
  ],
);

export const familyMembers = table(
  "family_members",
  {
    patientId: patientId().primaryKey(),
    name: text("name").notNull(),
    relationship: text("relationship").notNull(),
    phone: text("phone").notNull(),
  },
  (t) => [
    readOwn("family_members_read_own", own(t.patientId)),
    pgPolicy("family_members_add", {
      for: "insert",
      to: "authenticated",
      withCheck: ownWithConsent(t.patientId),
    }),
    pgPolicy("family_members_change", {
      for: "update",
      to: "authenticated",
      using: own(t.patientId),
      withCheck: ownWithConsent(t.patientId),
    }),
    pgPolicy("family_members_remove", {
      for: "delete",
      to: "authenticated",
      using: own(t.patientId),
    }),
  ],
);

export const healthProfiles = table(
  "health_profiles",
  {
    patientId: patientId().primaryKey(),
    breathlessness: smallint("breathlessness").notNull(),
    conditions: text("conditions").array().notNull().default([]),
    oxygen: text("oxygen").notNull(),
    smoking: text("smoking").notNull(),
    updatedAt: stamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    readOwn("health_profiles_read_own", own(t.patientId)),
    pgPolicy("health_profiles_add", {
      for: "insert",
      to: "authenticated",
      withCheck: ownWithConsent(t.patientId),
    }),
    pgPolicy("health_profiles_change", {
      for: "update",
      to: "authenticated",
      using: own(t.patientId),
      withCheck: ownWithConsent(t.patientId),
    }),
  ],
);

export const medicines = table(
  "medicines",
  {
    id: id(),
    patientId: patientId(),
    name: text("name").notNull(),
    schedule: text("schedule").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.patientId),
    readOwn("medicines_read_own", own(t.patientId)),
    pgPolicy("medicines_add", {
      for: "insert",
      to: "authenticated",
      withCheck: ownWithConsent(t.patientId),
    }),
  ],
);

export const watchLinks = table(
  "watch_links",
  {
    patientId: patientId().primaryKey(),
    linked: boolean("linked").notNull().default(false),
    linkedAt: stamp("linked_at"),
    unlinkedAt: stamp("unlinked_at"),
    lastSyncedAt: stamp("last_synced_at"),
  },
  (t) => [readOwn("watch_links_read_own", own(t.patientId))],
);

export const checkins = table(
  "checkins",
  {
    id: id(),
    patientId: patientId(),
    breathing: breathing("breathing").notNull(),
    phlegmChanged: boolean("phlegm_changed").notNull(),
    inhalerMore: boolean("inhaler_more").notNull(),
    fever: boolean("fever").notNull(),
    spo2: smallint("spo2"),
    byFamily: boolean("by_family").notNull().default(false),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.patientId, t.createdAt),
    check("rpm_checkins_spo2", sql`${t.spo2} BETWEEN 50 AND 100`),
    readOwn("checkins_read_own", own(t.patientId)),
    pgPolicy("checkins_add", {
      for: "insert",
      to: "authenticated",
      withCheck: ownWithConsent(t.patientId),
    }),
  ],
);

export const watchDaily = table(
  "watch_daily",
  {
    patientId: patientId(),
    day: date("day").notNull(),
    restingHr: smallint("resting_hr"),
    spo2Overnight: smallint("spo2_overnight"),
    breathingRate: smallint("breathing_rate"),
    sleepMinutes: smallint("sleep_minutes"),
    steps: integer("steps"),
  },
  (t) => [
    primaryKey({ columns: [t.patientId, t.day] }),
    readOwn("watch_daily_read_own", own(t.patientId)),
  ],
);
