import { sql, type SQL } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgPolicy,
  pgTableCreator,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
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
/** The care team of a signed-in nurse or doctor, otherwise null. */
const clinicalTeam = sql`(SELECT private.clinical_team_id())`;
const isClinicAdmin = sql`(SELECT private.staff_role()) = 'clinic_admin'`;

/** A patient reads only their own rows. */
const readOwn = (name: string, column: SQL) =>
  pgPolicy(name, { for: "select", to: "authenticated", using: column });
const own = (column: unknown) => sql`${column} = ${myPatientId}`;
/** Health data can only be written for oneself, and only after both consents. */
const select = (name: string, using: SQL) => pgPolicy(name, { for: "select", to: "authenticated", using });
/** A nurse or doctor reads the rows of their care team's patients (BR-81). */
const teamReads = (name: string, column: unknown) =>
  select(`${name}_staff_read`, sql`${column} IN (SELECT private.team_patient_ids())`);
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
    /** No longer used: the clinic is reached by email. */
    clinicPhone: text("clinic_phone"),
    /** Where patients write to their care team. The clinic admin keeps it. */
    clinicEmail: text("clinic_email"),
    /** Simulated patients belong only to a demo team (BR-87). */
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    pgPolicy("patient_read_team", {
      for: "select",
      to: "authenticated",
      using: sql`${t.id} IN (SELECT care_team_id FROM public.rpm_patients WHERE auth_user_id = ${signedInUser})`,
    }),
    select("care_teams_staff_read", sql`${t.id} = ${clinicalTeam} OR ${isClinicAdmin}`),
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
    /** No longer used: patients are known by email. Kept, with its old values. */
    phone: text("phone").unique(),
    fullName: text("full_name").notNull(),
    doctorId: uuid("doctor_id").references((): AnyPgColumn => staff.id),
    /** Invented by the simulator; belongs only to a demo team (BR-87). */
    isSimulated: boolean("is_simulated").notNull().default(false),
    /** The watch lent to the patient, as the nurse wrote it. */
    watchLoan: text("watch_loan"),
    /** When the nurse finished the onboarding checklist. */
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    dateOfBirth: date("date_of_birth"),
    gender: gender("gender"),
    city: text("city"),
    email: text("email"),
    reminderTime: time("reminder_time").notNull().default("09:00"),
    setupCompletedAt: timestamp("setup_completed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    /** One record to an email, however it is typed. Sign-up finds the record by it. */
    uniqueIndex("rpm_patients_email_unique").on(sql`lower(${t.email})`).where(sql`${t.email} <> ''`),
    readOwn("patient_read_own", sql`${t.authUserId} = ${signedInUser}`),
    select("patients_staff_read", sql`${t.careTeamId} = ${clinicalTeam}`),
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
    teamReads("consents", t.patientId),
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
    email: text("email"),
    /** No longer used. */
    phone: text("phone"),
  },
  (t) => [
    readOwn("family_members_read_own", own(t.patientId)),
    teamReads("family_members", t.patientId),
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
    teamReads("health_profiles", t.patientId),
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
    teamReads("medicines", t.patientId),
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
  (t) => [readOwn("watch_links_read_own", own(t.patientId)), teamReads("watch_links", t.patientId)],
);

/**
 * Every watch event the webhook accepted, once each (BR-02). Written only by `rpm_ingest_watch_event`; no
 * user can read it.
 */
export const inboundEvents = table(
  "inbound_events",
  {
    id: id(),
    senderEventId: text("sender_event_id").notNull().unique(),
    /** Empty when the sender named no patient we know. */
    patientId: uuid("patient_id").references(() => patients.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    /** When the sender says it happened, which is where its readings are placed (BR-03). */
    recordedAt: stamp("recorded_at").notNull(),
    /** As received. Empty when the watch was not linked, so nothing was taken (BR-103). */
    payload: jsonb("payload"),
    receivedAt: stamp("received_at").notNull().defaultNow(),
  },
  (t) => [index().on(t.patientId, t.recordedAt)],
).enableRLS();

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
    /** Why this check-in is urgent. Set by the database, whatever the sender puts here. */
    urgentReasons: text("urgent_reasons").array().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.patientId, t.createdAt),
    check("rpm_checkins_spo2", sql`${t.spo2} BETWEEN 50 AND 100`),
    readOwn("checkins_read_own", own(t.patientId)),
    teamReads("checkins", t.patientId),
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
    teamReads("watch_daily", t.patientId),
  ],
);

export const staffRole = pgEnum(`${APP_PREFIX}_staff_role`, ["nurse", "doctor", "clinic_admin", "platform_admin"]);
export const staffStatus = pgEnum(`${APP_PREFIX}_staff_status`, ["invited", "active", "deactivated"]);

export const staff = table(
  "staff",
  {
    id: id(),
    /** Empty until an invitation is accepted. */
    authUserId: uuid("auth_user_id").unique(),
    role: staffRole("role").notNull(),
    /** Empty for admins, who belong to no care team. */
    careTeamId: uuid("care_team_id").references(() => careTeams.id),
    fullName: text("full_name").notNull(),
    email: text("email").notNull().unique(),
    mobile: text("mobile"),
    status: staffStatus("status").notNull().default("invited"),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.careTeamId),
    select("staff_read_self", sql`${t.authUserId} = ${signedInUser}`),
    select("staff_read_team", sql`${t.careTeamId} = ${clinicalTeam}`),
    select("staff_read_admin", isClinicAdmin),
  ],
);

/** Unused since MFA was removed; kept so it can be restored. No user can read this. */
export const staffSecurity = table("staff_security", {
  staffId: uuid("staff_id")
    .primaryKey()
    .references(() => staff.id, { onDelete: "cascade" }),
  totpFactorId: uuid("totp_factor_id"),
  lastCode: text("last_code"),
  lastCodeAt: stamp("last_code_at"),
});

/** When each staff sign-in was last used, for the 30-minute limit (BR-78). No user can read this. */
export const staffSessions = table("staff_sessions", {
  sessionId: uuid("session_id").primaryKey(),
  staffId: uuid("staff_id")
    .notNull()
    .references(() => staff.id, { onDelete: "cascade" }),
  lastSeenAt: stamp("last_seen_at").notNull().defaultNow(),
});

/** Append-only: a trigger refuses every change and removal. */
export const auditLog = table(
  "audit_log",
  {
    id: id(),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staff.id),
    staffName: text("staff_name").notNull(),
    staffRole: staffRole("staff_role").notNull(),
    action: text("action").notNull(),
    /** The patient's code, never their id or name, so the row outlives their data (BR-89). */
    patientCode: text("patient_code"),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.createdAt),
    index().on(t.patientCode),
    select("audit_log_admin_read", isClinicAdmin),
  ],
);

/** Checklist items the nurse has ticked. Written only through `rpm_set_onboarding_item`. */
export const onboardingItems = table(
  "onboarding_items",
  {
    patientId: patientId(),
    item: text("item").notNull(),
    done: boolean("done").notNull(),
    tickedBy: uuid("ticked_by")
      .notNull()
      .references(() => staff.id),
    tickedAt: stamp("ticked_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.patientId, t.item] }), teamReads("onboarding_items", t.patientId)],
);

/** Messages to send. They carry the patient code, never a name or a reading. */
export const outbox = table(
  "outbox",
  {
    id: id(),
    patientId: patientId(),
    patientCode: text("patient_code").notNull(),
    channel: text("channel").notNull(),
    kind: text("kind").notNull(),
    body: text("body").notNull(),
    /** `test_mode`: recorded only, as no provider is connected. */
    status: text("status").notNull(),
    attempts: integer("attempts").notNull().default(0),
    /** Set on staff alert messages. */
    alertId: uuid("alert_id").references((): AnyPgColumn => alerts.id, { onDelete: "cascade" }),
    recipientStaffId: uuid("recipient_staff_id").references(() => staff.id),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.patientId),
    check("rpm_outbox_status", sql`${t.status} IN ('queued', 'sent', 'failed', 'test_mode')`),
    teamReads("outbox", t.patientId),
  ],
);

/** Clinic default limits by version, seeded from `src/utils/thresholds.ts` (BR-20). */
export const thresholdVersions = table(
  "threshold_versions",
  {
    version: integer("version").primaryKey(),
    rules: jsonb("rules").notNull(),
    isSignedOff: boolean("is_signed_off").notNull().default(false),
    createdAt: createdAt(),
  },
  () => [select("threshold_versions_staff_read", sql`${clinicalTeam} IS NOT NULL`)],
);

/** A doctor's limits for one patient, used instead of the clinic default (BR-65). */
export const patientThresholds = table(
  "patient_thresholds",
  {
    patientId: patientId(),
    rule: text("rule").notNull(),
    limitValue: numeric("limit_value", { mode: "number" }).notNull(),
    /** Empty for `critical_spo2`, which fires on one reading. */
    days: smallint("days"),
    reason: text("reason").notNull(),
    setBy: uuid("set_by")
      .notNull()
      .references(() => staff.id),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.patientId, t.rule] }),
    check("rpm_patient_thresholds_days", sql`${t.days} >= 2`),
    check("rpm_patient_thresholds_days_needed", sql`${t.rule} = 'critical_spo2' OR ${t.days} IS NOT NULL`),
    teamReads("patient_thresholds", t.patientId),
  ],
);

/** Every change a doctor makes to a patient's limits (BR-66). Written only through `rpm_set_patient_limits`. */
export const thresholdChanges = table(
  "threshold_changes",
  {
    id: id(),
    patientId: patientId(),
    rule: text("rule").notNull(),
    /** Empty, with `days`, when the patient went back to the clinic default. */
    limitValue: numeric("limit_value", { mode: "number" }),
    days: smallint("days"),
    reason: text("reason").notNull(),
    changedBy: uuid("changed_by")
      .notNull()
      .references(() => staff.id),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.patientId, t.createdAt), teamReads("threshold_changes", t.patientId)],
);

/**
 * A doctor's starting baseline (BR-29), used until the patient's own can be worked out. The newest of
 * each measurement counts. Written only through `rpm_set_starting_baseline`.
 */
export const startingBaselines = table(
  "starting_baselines",
  {
    id: id(),
    patientId: patientId(),
    /** A column of `watch_daily`. */
    measure: text("measure").notNull(),
    value: numeric("value", { mode: "number" }).notNull(),
    reason: text("reason").notNull(),
    setBy: uuid("set_by")
      .notNull()
      .references(() => staff.id),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.patientId, t.measure), teamReads("starting_baselines", t.patientId)],
);

export const alertLevel = pgEnum(`${APP_PREFIX}_alert_level`, ["review", "urgent"]);
export const alertStatus = pgEnum(`${APP_PREFIX}_alert_status`, ["open", "acknowledged", "resolved"]);

/** Written only by the database's rule functions. Patients and admins read none. */
export const alerts = table(
  "alerts",
  {
    id: id(),
    patientId: patientId(),
    rule: text("rule").notNull(),
    level: alertLevel("level").notNull(),
    status: alertStatus("status").notNull().default("open"),
    thresholdVersion: integer("threshold_version")
      .notNull()
      .references(() => thresholdVersions.version),
    /** `clinic` default or `patient` specific (FEAT-02 15). */
    thresholdSource: text("threshold_source").notNull(),
    /** The values that fired the rule. */
    details: jsonb("details").notNull(),
    /** When the readings were recorded, not when they arrived (BR-03). */
    windowStart: stamp("window_start").notNull(),
    windowEnd: stamp("window_end").notNull(),
    openedAt: stamp("opened_at").notNull().defaultNow(),
    /** The earliest reading behind the alert. Set by the database and never moved (BR-26, BR-28). */
    firstWindowStart: stamp("first_window_start"),
    /** How the alert was resolved. `false_alarm` lets its days back into the baseline (BR-26). */
    outcome: text("outcome"),
    /** Whoever acknowledged first, or was handed the alert (BR-48-50). */
    ownerId: uuid("owner_id").references(() => staff.id),
    /** The first acknowledgement, which time to acknowledge is measured to (BR-54). */
    acknowledgedAt: stamp("acknowledged_at"),
    resolvedAt: stamp("resolved_at"),
    resolveNote: text("resolve_note"),
    /** When it became Urgent, which is where the escalation clock starts (BR-31). Set by the database. */
    urgentAt: stamp("urgent_at"),
    updatedAt: stamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index().on(t.patientId),
    /** One alert that is not resolved per patient and rule (BR-16). */
    uniqueIndex("rpm_alerts_one_open").on(t.patientId, t.rule).where(sql`${t.status} <> 'resolved'`),
    check(
      "rpm_alerts_outcome",
      sql`${t.outcome} IN ('called_no_action', 'self_management', 'clinic_visit', 'emergency_care', 'false_alarm', 'unreachable')`,
    ),
    teamReads("alerts", t.patientId),
  ],
);

export const alertEvents = table(
  "alert_events",
  {
    id: id(),
    alertId: uuid("alert_id")
      .notNull()
      .references(() => alerts.id, { onDelete: "cascade" }),
    patientId: patientId(),
    /** `opened`, `updated`, `raised`, `notified`, `acknowledged`, `handed_over`, `owner_told`,
     * `reminded` or `resolved`. */
    kind: text("kind").notNull(),
    level: alertLevel("level").notNull(),
    details: jsonb("details").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.alertId), teamReads("alert_events", t.patientId)],
);

/** The nurse task list: data gaps and missed check-ins. Never alerts (BR-15). */
export const tasks = table(
  "tasks",
  {
    id: id(),
    patientId: patientId(),
    /** `data_gap` or `missed_checkins`. */
    kind: text("kind").notNull(),
    /** The day the gap began, so one gap is one task. */
    since: date("since").notNull(),
    createdAt: createdAt(),
    closedAt: stamp("closed_at"),
  },
  (t) => [
    uniqueIndex("rpm_tasks_one_per_gap").on(t.patientId, t.kind, t.since),
    uniqueIndex("rpm_tasks_one_open").on(t.patientId, t.kind).where(sql`${t.closedAt} IS NULL`),
    teamReads("tasks", t.patientId),
  ],
);

/** One row for each engine tick (BR-98). */
export const heartbeats = table(
  "heartbeats",
  {
    id: id(),
    tickedAt: stamp("ticked_at").notNull().defaultNow(),
  },
  (t) => [
    index().on(t.tickedAt),
    select("heartbeats_platform_read", sql`(SELECT private.staff_role()) = 'platform_admin'`),
  ],
);

/**
 * A missed engine heartbeat (BR-98), one row per outage. Written only by the database's own check. Nobody is
 * told yet, as no provider is connected: `test_mode`.
 */
export const engineAlarms = table(
  "engine_alarms",
  {
    id: id(),
    /** The last heartbeat before the gap. Empty when there had never been one. */
    lastTickAt: stamp("last_tick_at"),
    raisedAt: stamp("raised_at").notNull().defaultNow(),
    status: text("status").notNull().default("test_mode"),
  },
  (t) => [
    unique("rpm_engine_alarms_one_per_gap").on(t.lastTickAt).nullsNotDistinct(),
    select("engine_alarms_platform_read", sql`(SELECT private.staff_role()) = 'platform_admin'`),
  ],
);

/** The current baseline of each measurement that has one (BR-25, BR-30). Written only by the database. */
export const baselines = table(
  "baselines",
  {
    patientId: patientId(),
    /** A column of `watch_daily`. */
    measure: text("measure").notNull(),
    median: numeric("median", { mode: "number" }).notNull(),
    /** The patient's usual spread: the median distance from their median. */
    spread: numeric("spread", { mode: "number" }).notNull(),
    low: numeric("low", { mode: "number" }).notNull(),
    high: numeric("high", { mode: "number" }).notNull(),
    /** The days it was calculated from. */
    sourceDays: date("source_days").array().notNull(),
    /** The day an open alert froze it at (BR-28). */
    frozenSince: date("frozen_since"),
    thresholdVersion: integer("threshold_version")
      .notNull()
      .references(() => thresholdVersions.version),
    computedAt: stamp("computed_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.patientId, t.measure] }),
    teamReads("baselines", t.patientId),
    // Patient screens show the same usual range that staff see (BR-100).
    readOwn("baselines_read_own", own(t.patientId)),
  ],
);

/** Days a nurse or doctor left out of the baseline (BR-27). Written only through `rpm_exclude_baseline_days`. */
export const baselineExclusions = table(
  "baseline_exclusions",
  {
    patientId: patientId(),
    day: date("day").notNull(),
    reason: text("reason").notNull(),
    excludedBy: uuid("excluded_by")
      .notNull()
      .references(() => staff.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.patientId, t.day] }), teamReads("baseline_exclusions", t.patientId)],
);

/** In-app alert notices (BR-32, BR-33). Each staff member reads their own, by patient code only. */
export const notifications = table(
  "notifications",
  {
    id: id(),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staff.id),
    patientId: patientId(),
    patientCode: text("patient_code").notNull(),
    alertId: uuid("alert_id")
      .notNull()
      .references(() => alerts.id, { onDelete: "cascade" }),
    /** The escalation step that sent it, e.g. `urgent_doctor`. */
    step: text("step").notNull(),
    createdAt: createdAt(),
    readAt: stamp("read_at"),
  },
  (t) => [
    uniqueIndex("rpm_notifications_one_per_step").on(t.alertId, t.staffId, t.step),
    index().on(t.staffId, t.readAt),
    select("notifications_read_own", sql`${t.staffId} = (SELECT private.staff_id())`),
  ],
);

/**
 * Notices a user has read, for those worked out from other records (a task, a check-in, a rota gap). Staff
 * alert notices keep their own `read_at`. `key` names the event and holds no patient data.
 */
export const noticeReads = table(
  "notice_reads",
  {
    userId: uuid("user_id").notNull(),
    key: text("key").notNull(),
    readAt: stamp("read_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.key] }),
    check("rpm_notice_reads_key", sql`length(${t.key}) <= 100`),
    select("notice_reads_read_own", sql`${t.userId} = ${signedInUser}`),
    pgPolicy("notice_reads_add_own", {
      for: "insert",
      to: "authenticated",
      withCheck: sql`${t.userId} = ${signedInUser}`,
    }),
  ],
);

/** Who is on call and when (BR-41). The clinic admin adds and removes shifts. */
export const onCallShifts = table(
  "on_call_shifts",
  {
    id: id(),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staff.id),
    startsAt: stamp("starts_at").notNull(),
    endsAt: stamp("ends_at").notNull(),
  },
  (t) => [
    check("rpm_on_call_shifts_ends_after_start", sql`${t.endsAt} > ${t.startsAt}`),
    select("on_call_shifts_staff_read", sql`${clinicalTeam} IS NOT NULL OR ${isClinicAdmin}`),
    // Only an active nurse or doctor can be put on call.
    pgPolicy("on_call_shifts_admin_add", {
      for: "insert",
      to: "authenticated",
      withCheck: sql`${isClinicAdmin} AND ${t.staffId} IN (SELECT id FROM rpm_staff WHERE role IN ('nurse', 'doctor') AND status = 'active')`,
    }),
    pgPolicy("on_call_shifts_admin_remove", { for: "delete", to: "authenticated", using: isClinicAdmin }),
  ],
);

/** Days that are not working days (BR-34). Read by the engine; kept by the clinic admin. */
export const publicHolidays = table(
  "public_holidays",
  {
    day: date("day").primaryKey(),
    name: text("name").notNull(),
  },
  () => [
    select("public_holidays_staff_read", sql`${clinicalTeam} IS NOT NULL OR ${isClinicAdmin}`),
    pgPolicy("public_holidays_admin_add", { for: "insert", to: "authenticated", withCheck: isClinicAdmin }),
    pgPolicy("public_holidays_admin_remove", { for: "delete", to: "authenticated", using: isClinicAdmin }),
  ],
);

const platformReads = (name: string) => select(name, sql`(SELECT private.staff_role()) = 'platform_admin'`);

/** One run of the scenario library (BR-96). Written by the test reporter only; no patient data. */
export const scenarioRuns = table(
  "scenario_runs",
  {
    id: id(),
    startedAt: stamp("started_at").notNull(),
    finishedAt: stamp("finished_at").notNull(),
    /** The newest migration in the database, which holds the rules that ran. */
    ruleVersion: text("rule_version").notNull(),
    thresholdVersion: integer("threshold_version")
      .notNull()
      .references(() => thresholdVersions.version),
    /** Whether every scenario of the library was run. */
    complete: boolean("complete").notNull(),
    passed: integer("passed").notNull(),
    failed: integer("failed").notNull(),
  },
  (t) => [index().on(t.finishedAt), platformReads("scenario_runs_platform_read")],
);

export const scenarioResults = table(
  "scenario_results",
  {
    runId: uuid("run_id")
      .notNull()
      .references(() => scenarioRuns.id, { onDelete: "cascade" }),
    scenario: text("scenario").notNull(),
    name: text("name").notNull(),
    /** Requirement ids, and the alert rules it tests (FEAT-15 8). */
    requirements: text("requirements").array().notNull(),
    rules: text("rules").array().notNull(),
    /** The expected result in words. */
    expected: text("expected").notNull(),
    passed: boolean("passed").notNull(),
    failure: text("failure"),
  },
  (t) => [primaryKey({ columns: [t.runId, t.scenario] }), platformReads("scenario_results_platform_read")],
);

/**
 * The clinic's fixed settings: one row, which the engine and the screens both read. Changed by migration only;
 * no user can write it.
 */
export const clinicSettings = table(
  "clinic_settings",
  {
    id: boolean("id").primaryKey().default(true),
    /** ISO weekdays: 1 is Monday. */
    workingDays: smallint("working_days").array().notNull(),
    workingStarts: time("working_starts").notNull(),
    workingEnds: time("working_ends").notNull(),
    /** A Review alert still open at this time on a working day goes to the doctor (BR-36). */
    reviewDoctorAt: time("review_doctor_at").notNull(),
    urgentDoctorMinutes: integer("urgent_doctor_minutes").notNull(),
    urgentOnCallMinutes: integer("urgent_on_call_minutes").notNull(),
    /** The short steps of demo teams (BR-43). */
    demoUrgentDoctorMinutes: integer("demo_urgent_doctor_minutes").notNull(),
    demoUrgentOnCallMinutes: integer("demo_urgent_on_call_minutes").notNull(),
    urgentReminderMinutes: integer("urgent_reminder_minutes").notNull(),
    syncNudgeHours: integer("sync_nudge_hours").notNull(),
    onCallDayStarts: time("on_call_day_starts").notNull(),
    /** The pilot's targets (PRD 1.4). */
    ackTargetMinutes: integer("ack_target_minutes").notNull(),
    ackTargetPercent: integer("ack_target_percent").notNull(),
    falseAlarmTargetPercent: integer("false_alarm_target_percent").notNull(),
  },
  (t) => [
    check("rpm_clinic_settings_one_row", sql`${t.id}`),
    check(
      "rpm_clinic_settings_days",
      sql`cardinality(${t.workingDays}) > 0 AND ${t.workingDays} <@ ARRAY[1,2,3,4,5,6,7]::smallint[]`,
    ),
    check("rpm_clinic_settings_hours", sql`${t.workingEnds} > ${t.workingStarts}`),
    check(
      "rpm_clinic_settings_steps",
      sql`${t.urgentDoctorMinutes} > 0 AND ${t.urgentOnCallMinutes} > ${t.urgentDoctorMinutes} AND ${t.demoUrgentDoctorMinutes} > 0 AND ${t.demoUrgentOnCallMinutes} > ${t.demoUrgentDoctorMinutes}`,
    ),
    select("clinic_settings_read", sql`true`),
  ],
);

/** The choices the clinic offers, by list. `value` is what records store. Changed by migration only. */
export const lookupOptions = table(
  "lookup_options",
  {
    list: text("list").notNull(),
    value: text("value").notNull(),
    label: text("label").notNull(),
    note: text("note").notNull().default(""),
    sortOrder: smallint("sort_order").notNull(),
    /** An inactive choice is not offered or accepted, but still names old records. */
    isActive: boolean("is_active").notNull().default(true),
    /** Cannot be chosen together with another of its list. */
    isExclusive: boolean("is_exclusive").notNull().default(false),
    isDefault: boolean("is_default").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.list, t.value] }), select("lookup_options_read", sql`true`)],
);
