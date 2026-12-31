/** The lists of `rpm_lookup_options`. */
export type LookupList =
  | "reminder_time"
  | "gender"
  | "breathlessness"
  | "condition"
  | "oxygen"
  | "smoking"
  | "breathing"
  | "alert_outcome"
  | "checklist_item";

export type LookupOption = {
  /** What records store. */
  value: string;
  label: string;
  note: string;
  isActive: boolean;
  /** Cannot be chosen together with another of its list. */
  isExclusive: boolean;
  isDefault: boolean;
};

export type Lookups = Record<LookupList, LookupOption[]>;

/** The row of `rpm_clinic_settings`. Times are HH:MM in India; working days are ISO weekdays, 1 is Monday. */
export type ClinicSettings = {
  workingDays: number[];
  workingStarts: string;
  workingEnds: string;
  reviewDoctorAt: string;
  urgentDoctorMinutes: number;
  urgentOnCallMinutes: number;
  demoUrgentDoctorMinutes: number;
  demoUrgentOnCallMinutes: number;
  urgentReminderMinutes: number;
  syncNudgeHours: number;
  onCallDayStarts: string;
  ackTargetMinutes: number;
  ackTargetPercent: number;
  falseAlarmTargetPercent: number;
};

/** The parts of the newest thresholds version that screens put into words. */
export type CareRules = { windowDays: number; minDays: number; dataGapHours: number; missedCheckinDays: number };
