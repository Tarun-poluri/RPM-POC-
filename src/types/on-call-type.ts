/** What the shift form sends. Both times are India time, as `datetime-local` gives them. */
export type NewShiftInput = { staffId: string; startsAt: string; endsAt: string };

/** What the holiday form sends. `day` is YYYY-MM-DD. */
export type NewHolidayInput = { day: string; name: string };

/** A nurse or doctor who can be put on call. */
export type OnCallStaff = { id: string; label: string };

export type OnCallPerson = { name: string; roleLabel: string; until: string };

/** A current or coming shift. An inactive person's shift covers nothing. */
export type OnCallShift = { id: string; name: string; from: string; to: string; isActive: boolean; isNow: boolean };

/** One rota day, from the clinic's start time to the same time next day. `gaps` is empty when someone is on call throughout. */
export type OnCallDay = { day: string; label: string; isToday: boolean; people: string[]; gaps: string[] };

export type Holiday = { day: string; label: string; name: string };

export type OnCallData = {
  onCallNow: OnCallPerson[];
  days: OnCallDay[];
  /** HH:MM in India. */
  dayStarts: string;
  /** "Monday to Friday, 9:00 to 18:00". */
  workingHours: string;
  urgentSteps: { time: string; who: string }[];
  reviewDoctorAt: { time: string; words: string };
  shifts: OnCallShift[];
  holidays: Holiday[];
  staff: OnCallStaff[];
  /** Today in India, YYYY-MM-DD: the first day a holiday can be added. */
  today: string;
  fetchedAt: number;
};
