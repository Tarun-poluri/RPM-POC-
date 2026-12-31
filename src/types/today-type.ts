/** One open or acknowledged alert on the Today screen. */
export type TodayAlert = {
  id: string;
  level: "urgent" | "review";
  status: "open" | "acknowledged";
  name: string;
  /** Patient code and age. */
  meta: string;
  rule: string;
  values: string;
  openedAt: string;
  raisedAt: string | null;
  owner: string | null;
  isMine: boolean;
};

/** One row of the nurse task list. */
export type TodayTask = {
  id: string;
  patientId: string;
  name: string;
  meta: string;
  email: string;
  label: string;
  since: string;
};

/** A monitored patient whose watch is not linked (BR-04). */
export type UnlinkedPatient = {
  patientId: string;
  name: string;
  meta: string;
  email: string;
  /** Null when no watch data ever arrived. */
  lastWatchData: string | null;
};

/** Response figures for the care team, without simulated patients (FEAT-06 10-12). */
export type TodayMetrics = {
  acknowledged: number;
  /** Null before the first acknowledgement. */
  medianMinutes: number | null;
  urgentDue: number;
  urgentInTime: number;
  rules: { rule: string; label: string; resolved: number; falseAlarms: number }[];
  targets: { ackMinutes: number; ackPercent: number; falseAlarmPercent: number };
};

export type TodayData = {
  fetchedAt: number;
  updatedAt: string;
  date: string;
  teamName: string;
  /** "working hours 9:00–18:00, Monday to Friday". */
  workingHours: string;
  /** Sorted by level, then those nobody has acknowledged, then the oldest. */
  alerts: TodayAlert[];
  tasks: TodayTask[];
  unlinked: UnlinkedPatient[];
  monitored: number;
  resolvedToday: number;
  metrics: TodayMetrics;
};
