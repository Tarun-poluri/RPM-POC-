import type { WatchValues } from "./events";

/** The care team that holds every simulated patient, and no other patient (BR-87). */
export const SIM_TEAM = {
  name: "Simulator (demo)",
  clinicName: "Demo Clinic",
  clinicPhone: "[CLINIC NUMBER]",
  isDemo: true,
};

export const SIM_STAFF = {
  nurse: { email: "sim-nurse@clinic.example", role: "nurse" as const, fullName: "Sim Nurse" },
  doctor: { email: "sim-doctor@clinic.example", role: "doctor" as const, fullName: "Dr Sim Doctor" },
};

/** Days of history a simulated patient has, unless their story says otherwise (BR-23). */
export const HISTORY_DAYS = 30;

export type SimPatient = {
  code: string;
  fullName: string;
  /** Starts with 0 after the country code, which no real Indian mobile does. */
  phone: string;
  dateOfBirth: string;
  story: string;
  historyDays: number;
  /** The values of a day, or null when the watch sends nothing for it. */
  values: (before: number) => WatchValues | null;
  /** The newest day they checked in on, as days before today. */
  lastCheckin: number;
  /** A story that stops: nothing new is added when the seed is run again. */
  stops?: "watch" | "checkins";
  /** The day, as days before today, on which the watch link was revoked. */
  revokedOn?: number;
  /** How the history is sent: every event twice, or newest first. */
  delivery?: "twice" | "newest_first";
};

const NAMES = [
  "Anil Deshpande", "Kavita Rao", "Suresh Pillai", "Neha Bansal", "Imran Qureshi", "Sarla Joshi", "Vikram Sethi",
  "Latha Krishnan", "Harish Gowda", "Pushpa Devi", "Naveen Reddy", "Shobha Kulkarni", "Dilip Chatterjee",
  "Usha Menon", "Rajendra Yadav", "Farida Ansari", "Mohan Lal", "Geeta Bhat", "Prakash Jain", "Sunanda Das",
];

/** A small repeatable wobble, far inside every limit. */
const wobble = (seed: number, spread: number) => ((seed * 7) % (spread * 2 + 1)) - spread;

const usual = (index: number, before: number): Required<WatchValues> => ({
  resting_hr: 72 + (index % 8) + wobble(before, 1),
  spo2_overnight: 95 + wobble(before + index, 1),
  breathing_rate: 15 + (index % 3) + wobble(before, 1),
  sleep_minutes: 420 + wobble(before + index, 20),
  steps: 3200 + wobble(before + index, 400),
});

type Story = Partial<Omit<SimPatient, "code" | "fullName" | "phone" | "dateOfBirth" | "values">> & {
  change?: (before: number, day: Required<WatchValues>) => WatchValues | null;
};

/** By patient number. Everyone else is stable. */
const STORIES: Record<number, Story> = {
  13: { story: "Stable; every message arrives twice", delivery: "twice" },
  14: { story: "Stable; history arrives newest first", delivery: "newest_first" },
  15: {
    story: "Slow flare-up: resting heart rate far above usual (Review)",
    change: (before, day) => (before <= 3 ? { ...day, resting_hr: day.resting_hr + 15 } : day),
  },
  16: {
    story: "One low SpO2 night, which must not alert",
    change: (before, day) => (before === 3 ? { ...day, spo2_overnight: 84 } : day),
  },
  17: {
    story: "Watch battery died: no data for days",
    stops: "watch",
    change: (before, day) => (before >= 3 ? day : null),
  },
  18: { story: "Missed check-ins", stops: "checkins", lastCheckin: 5 },
  19: { story: "Baseline still building", historyDays: 8 },
  20: { story: "Garmin link revoked", stops: "watch", revokedOn: 3, change: (before, day) => (before >= 4 ? day : null) },
};

export const CAST: SimPatient[] = NAMES.map((fullName, index) => {
  const number = index + 1;
  const { change, ...story } = STORIES[number] ?? {};
  const tag = String(number).padStart(2, "0");
  return {
    code: `SIM-${tag}`,
    fullName,
    phone: `9100000000${tag}`,
    dateOfBirth: `${1950 + (index % 15)}-0${(index % 9) + 1}-15`,
    story: "Stable",
    historyDays: HISTORY_DAYS,
    lastCheckin: 1,
    values: (before) => (change ? change(before, usual(index, before)) : usual(index, before)),
    ...story,
  };
});

/** Who the live demo is run on. */
export const LIVE_DEMO = { "red-flag": "SIM-01", "flare-up": "SIM-15" } as const;
