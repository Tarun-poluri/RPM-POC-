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
