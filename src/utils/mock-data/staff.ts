import { DOCTOR_PATH, NURSE_PATH } from "@/utils/constant";
import type { Tone } from "@/types/ui-type";

export type QueueItem = {
  code: string;
  name: string;
  meta: string;
  reason: string;
  /** Secondary line under the reason. */
  detail?: string;
  status?: string;
  chip?: { tone: Tone; label: string };
  action: { label: string; href: string; variant?: "primary" | "ghost" | "danger" };
};

export type QueueGroup = {
  tone: Tone;
  label: string;
  title: string;
  items: QueueItem[];
};

export const NURSE_QUEUE: QueueGroup[] = [
  {
    tone: "urgent",
    label: "Urgent",
    title: "Call the patient now",
    items: [
      {
        code: "P-0042",
        name: "Ramesh Kumar",
        meta: "P-0042 · 70 y",
        reason: "Check-in at 09:12: breathing much worse, phlegm changed",
        status: "Not acknowledged · goes to Dr Arjun Rao at 09:22",
        action: { label: "Open", href: NURSE_PATH.PATIENTS, variant: "danger" },
      },
    ],
  },
  {
    tone: "review",
    label: "Review",
    title: "Look at today, in working hours",
    items: [
      {
        code: "P-0017",
        name: "Meena Pillai",
        meta: "P-0017 · 64 y",
        reason: "Resting heart rate above usual range for 3 days",
        status: "Not acknowledged · goes to doctor at 11:00",
        action: { label: "Open", href: NURSE_PATH.PATIENTS },
      },
      {
        code: "P-0029",
        name: "Suresh Babu",
        meta: "P-0029 · 72 y",
        reason: "Overnight SpO2 below usual range for 2 nights",
        status: "Acknowledged by you at 09:20",
        action: { label: "Open", href: NURSE_PATH.PATIENTS, variant: "ghost" },
      },
    ],
  },
  {
    tone: "gap",
    label: "Tasks",
    title: "Data gaps and follow-ups",
    items: [
      {
        code: "P-0051",
        name: "Farida Khan",
        meta: "P-0051 · 67 y",
        reason: "No watch data for 26 hours. WhatsApp reminder sent at 12 hours.",
        status: "Ask about the watch and charging",
        action: { label: "Call patient", href: "tel:+910000000000", variant: "ghost" },
      },
      {
        code: "P-0033",
        name: "Gopal Rao",
        meta: "P-0033 · 69 y",
        reason: "No check-in for 2 days",
        status: "Watch data still arriving",
        action: { label: "Call patient", href: "tel:+910000000000", variant: "ghost" },
      },
      {
        code: "P-0058",
        name: "Anil Joshi",
        meta: "P-0058 · 61 y",
        reason: "New patient: first watch data hasn't arrived yet",
        status: "Set up yesterday by you",
        action: { label: "Open checklist", href: NURSE_PATH.ADD_PATIENT, variant: "ghost" },
      },
    ],
  },
];

export const DOCTOR_NEEDS_YOU: QueueItem[] = [
  {
    code: "P-0017",
    name: "Meena Pillai",
    meta: "P-0017 · 64 y",
    chip: { tone: "review", label: "Review" },
    reason: "Resting heart rate above usual range for 3 days",
    detail: "Came to you at 11:00 · not acknowledged in working hours",
    action: { label: "Review", href: DOCTOR_PATH.PATIENTS },
  },
  {
    code: "P-0029",
    name: "Suresh Babu",
    meta: "P-0029 · 72 y",
    chip: { tone: "review", label: "Review" },
    reason: "Overnight SpO2 below usual range for 2 nights",
    detail: 'Handed over by Priya Nair at 10:05: "Please review his inhaler plan."',
    action: { label: "Review", href: DOCTOR_PATH.PATIENTS },
  },
];

export const DOCTOR_REVIEWS: QueueItem[] = [
  {
    code: "P-0058",
    name: "Anil Joshi",
    meta: "P-0058 · new today",
    reason: "Check the health details the patient entered at setup",
    action: { label: "Open", href: DOCTOR_PATH.PATIENTS, variant: "ghost" },
  },
  {
    code: "P-0061",
    name: "Kavita Desai",
    meta: "P-0061 · 66 y",
    reason: "Usual range still building (7 of 10 days). You can set a starting baseline.",
    action: { label: "Set baseline", href: DOCTOR_PATH.LIMITS, variant: "ghost" },
  },
];

export const CARE_TEAM_STATS = [
  { label: "Urgent open", value: "0" },
  { label: "Review open", value: "2" },
  { label: "Resolved today", value: "3" },
  { label: "Urgent acknowledged in 10 min", value: "100%", note: "Target 90%" },
];
