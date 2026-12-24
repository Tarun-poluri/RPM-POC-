import type { Trend } from "@/types/ui-type";

export const PATIENT = {
  firstName: "Lakshmi",
  name: "Lakshmi Iyer",
  initials: "LI",
  code: "P-0036",
  phone: "+91 98765 43210",
  email: "lakshmi.i@example.com",
  dateOfBirth: "14/03/1958",
  city: "Chennai",
  careTeam: "Pulmonary A, [CLINIC NAME]",
  family: { name: "Karthik Iyer", relationship: "Son", phone: "+91 98400 55667" },
  medicines: [
    { name: "Tiotropium inhaler", schedule: "Once a day" },
    { name: "Salbutamol inhaler (rescue)", schedule: "When needed" },
    { name: "Amlodipine", schedule: "Once a day" },
  ],
};

export type Patient = typeof PATIENT;

export const REMINDER_TIMES = ["9:00 am", "8:00 am", "12:00 pm", "7:00 pm"];

export const WEEK_SUMMARY = [
  { label: "Check-ins", value: "5 of 6 days" },
  { label: "Watch worn at night", value: "7 of 7 nights" },
];

export const CHECKIN_ANSWERS = [
  { label: "Breathing", value: "Same as usual" },
  { label: "Phlegm changed", value: "No" },
  { label: "Rescue inhaler more", value: "No" },
  { label: "Fever", value: "No" },
  { label: "SpO2 (your oximeter)", value: "95%" },
];

export type DayStatus = "same" | "worse" | "missed";

export const CHECKIN_DAYS: { day: number; status: DayStatus }[] = Array.from(
  { length: 14 },
  (_, index) => {
    const day = index + 4;
    const status: DayStatus = day === 6 || day === 12 ? "missed" : day === 10 ? "worse" : "same";
    return { day, status };
  },
);

export type PatientTrend = Trend & { inRange: boolean };

export const PATIENT_TRENDS: PatientTrend[] = [
  {
    label: "Overnight SpO2",
    value: "93%",
    usual: "Usual 92–94%",
    inRange: true,
    band: { y: 20, height: 20 },
    points: "0,30 23,20 46,30 69,40 92,30 115,20 138,30 162,30 185,40 208,20 231,30 254,50 277,30 300,30",
    description: "Overnight SpO2, 14 days, in the usual range except one night",
  },
  {
    label: "Resting heart rate",
    value: "81",
    usual: "Usual 79–84 beats a minute",
    inRange: true,
    band: { y: 18, height: 24 },
    points: "0,32 23,36 46,28 69,32 92,24 115,36 138,28 162,32 185,36 208,28 231,32 254,24 277,28 300,32",
    description: "Resting heart rate, 14 days, always in the usual range",
  },
  {
    label: "Breathing rate",
    value: "16",
    usual: "Usual 15–17 breaths a minute",
    inRange: true,
    band: { y: 18, height: 24 },
    points: "0,30 23,30 46,40 69,30 92,20 115,30 138,30 162,40 185,30 208,30 231,20 254,30 277,30 300,30",
    description: "Breathing rate, 14 days, always in the usual range",
  },
  {
    label: "Sleep last night",
    value: "5 h 10 m",
    usual: "Usual 6.5–7.5 hours",
    inRange: false,
    band: { y: 16, height: 18 },
    points: "0,25 23,21 46,28 69,23 92,33 115,25 138,27 162,19 185,25 208,31 231,23 254,28 277,31 300,52",
    description: "Sleep, 14 days, mostly in the usual range, shorter last night",
  },
];
