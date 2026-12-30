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
