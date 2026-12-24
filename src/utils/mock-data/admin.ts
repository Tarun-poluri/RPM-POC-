import type { KeyValue, Tone } from "@/types/ui-type";

export const CLINIC_ADMIN = { name: "Sunita Kulkarni", role: "Clinic admin" };
export const PLATFORM_ADMIN = { name: "Rahul S", role: "Platform admin" };

export type Member = {
  name: string;
  email: string;
  role: string;
  team: string;
  status: { tone: Tone; label: string };
  action: "Manage" | "Resend";
};

const active = { tone: "ok" as const, label: "Active" };

export const MEMBERS: Member[] = [
  { name: "Priya Nair", email: "priya.nair@clinic.example", role: "Nurse", team: "Pulmonary A", status: active, action: "Manage" },
  { name: "Rahul Menon", email: "rahul.menon@clinic.example", role: "Nurse", team: "Pulmonary A", status: active, action: "Manage" },
  { name: "Dr Arjun Rao", email: "arjun.rao@clinic.example", role: "Doctor", team: "Pulmonary A", status: active, action: "Manage" },
  { name: "Dr Neha Sharma", email: "neha.sharma@clinic.example", role: "Doctor", team: "Pulmonary B", status: active, action: "Manage" },
  { name: "Deepa Shetty", email: "deepa.shetty@clinic.example", role: "Nurse", team: "Pulmonary B", status: { tone: "info", label: "Invited 16 Dec" }, action: "Resend" },
  { name: "Sunita Kulkarni", email: "sunita.k@clinic.example", role: "Clinic admin", team: "All", status: active, action: "Manage" },
  { name: "Ravi Kumar", email: "ravi.kumar@clinic.example", role: "Nurse", team: "Pulmonary B", status: { tone: "gap", label: "Deactivated" }, action: "Manage" },
];

export const CARE_TEAMS: (KeyValue & { value: string })[] = [
  { label: "Pulmonary A", value: "2 nurses · 1 doctor · 24 patients" },
  { label: "Pulmonary B", value: "1 nurse · 1 doctor · 18 patients" },
];

export type Shift = { day: string; doctor: string; isToday?: boolean; warning?: string };

export const ON_CALL_DOCTORS = ["Dr Arjun Rao", "Dr Neha Sharma"];

export const SHIFTS: Shift[] = [
  { day: "Monday 14 Dec", doctor: "Dr Neha Sharma" },
  { day: "Tuesday 15 Dec", doctor: "Dr Arjun Rao" },
  { day: "Wednesday 16 Dec", doctor: "Dr Neha Sharma" },
  { day: "Thursday 17 Dec", doctor: "Dr Arjun Rao", isToday: true },
  { day: "Friday 18 Dec", doctor: "Dr Neha Sharma" },
  { day: "Saturday 19 Dec", doctor: "Dr Arjun Rao" },
  { day: "Sunday 20 Dec", doctor: "Nobody yet", warning: "Pick someone before Saturday" },
];

export const HOLIDAYS = [
  { label: "Friday 25 Dec", value: "Christmas" },
  { label: "Friday 1 Jan", value: "New Year's Day" },
  { label: "Tuesday 26 Jan", value: "Republic Day" },
];

export type AuditEntry = { time: string; who: string; what: string; patient: string };

export const AUDIT_LOG: AuditEntry[] = [
  { time: "11:20", who: "Dr Arjun Rao · Doctor", what: "Changed alert limits (reason recorded)", patient: "P-0017" },
  { time: "11:06", who: "Dr Arjun Rao · Doctor", what: "Acknowledged a Review alert", patient: "P-0017" },
  { time: "10:20", who: "Rahul S · Platform admin", what: "Asked for emergency access, 2 hours", patient: "P-0051" },
  { time: "10:05", who: "Priya Nair · Nurse", what: "Created patient, sent sign-in link", patient: "P-0058" },
  { time: "10:05", who: "Priya Nair · Nurse", what: "Handed over a Review alert to Dr Arjun Rao", patient: "P-0029" },
  { time: "09:40", who: "Priya Nair · Nurse", what: "Resolved an Urgent alert", patient: "P-0042" },
  { time: "09:15", who: "Priya Nair · Nurse", what: "Acknowledged an Urgent alert in the app", patient: "P-0042" },
  { time: "09:13", who: "Priya Nair · Nurse", what: "Viewed patient page", patient: "P-0042" },
];

export type Service = { name: string; status: string; detail: string; needsLook?: boolean };

export const SERVICES: Service[] = [
  { name: "Garmin data (ROOK)", status: "Working", detail: "Last received 2 min ago · 41 of 42 watches sent data in the last 24 h" },
  { name: "Alert engine", status: "Working", detail: "Runs every 30 s · last run 12 s ago" },
  { name: "WhatsApp and SMS", status: "1 failed", detail: "412 delivered today · 1 failed after retries", needsLook: true },
  { name: "Email", status: "Working", detail: "38 delivered today" },
  { name: "Message queue", status: "Working", detail: "0 waiting · oldest 0 s" },
  { name: "Database and sign-in", status: "Working", detail: "Mumbai region · backups done at 02:00" },
];

export type FailedMessage = { time: string; channel: string; to: string; about: string; problem: string };

export const FAILED_MESSAGES: FailedMessage[] = [
  { time: "08:47", channel: "SMS", to: "Rahul Menon (nurse)", about: "Review alert · P-0017", problem: "Provider timed out 3 times. WhatsApp and app copies were delivered." },
];

export type Scenario = { name: string; expected: string; failure?: string };

export const SCENARIOS: Scenario[] = [
  { name: 'Check-in says "Much worse"', expected: "Urgent alert, nurse paged at once" },
  { name: "Urgent not acknowledged", expected: "Doctor at 10 min, on-call at 30 min" },
  { name: "Two people press Acknowledge", expected: "First one owns it; second is told" },
  { name: "Acknowledge from an unknown number", expected: "Ignored and logged" },
  { name: "One low SpO2 night", expected: "No alert: needs a sustained breach" },
  { name: "Review opens on Saturday", expected: "Waits until Monday 9:00" },
  { name: "Review still open at 11:00", expected: "Goes to the doctor" },
  { name: "No watch data for 12 h, then 24 h", expected: "WhatsApp reminder, then nurse task; nobody paged" },
  { name: "No check-in for 2 days", expected: "Nurse task" },
  { name: "Day with an open alert", expected: "Left out of the usual range, unless resolved as a false alarm", failure: "Day 16 Dec was counted in the usual range" },
];
