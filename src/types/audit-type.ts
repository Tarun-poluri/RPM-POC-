export interface AuditRow {
  id: string;
  /** Date and time in India. */
  time: string;
  /** Staff name and role. */
  who: string;
  what: string;
  /** Empty when the action is not about one patient. */
  patientCode: string;
}

export interface AuditData {
  /** The patient code searched for. Empty for the whole log. */
  code: string;
  /** 1 is the newest entries. */
  page: number;
  hasOlder: boolean;
  entries: AuditRow[];
  fetchedAt: number;
}
