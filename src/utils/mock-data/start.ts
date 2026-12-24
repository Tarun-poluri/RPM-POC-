import {
  CLINIC_ADMIN_PATH as CA,
  DOCTOR_PATH as DR,
  NURSE_PATH as NU,
  PATIENT_PATH as PT,
  PLATFORM_ADMIN_PATH as PA,
  PUBLIC_PATH as PUB,
} from "@/utils/constant";
import type { NavItem } from "@/types/ui-type";

export type RoleFlow = {
  role: string;
  summary: string;
  steps: NavItem[];
  also?: NavItem[];
};

const staffSignIn: NavItem = { label: "Sign in", href: PUB.STAFF_LOGIN };

export const ROLE_FLOWS: RoleFlow[] = [
  {
    role: "Patient",
    summary: "Signs in once at the clinic with a phone code. After that, a WhatsApp link each day opens the check-in directly.",
    steps: [
      { label: "Sign in", href: PUB.LOGIN },
      { label: "Consent", href: PT.CONSENT },
      { label: "Your details", href: PT.DETAILS },
      { label: "Your health", href: PT.HEALTH },
      { label: "Link watch", href: PT.WATCH },
      { label: "Home", href: PT.HOME },
      { label: "Check-in", href: PT.CHECKIN },
      { label: "Saved", href: PT.SAVED },
    ],
    also: [
      { label: "Much worse: call 112/108", href: PT.CALL_NOW },
      { label: "My progress", href: PT.PROGRESS },
      { label: "Profile and settings", href: PT.PROFILE },
    ],
  },
  {
    role: "Nurse",
    summary: "First to respond. Gets Urgent alerts at once on WhatsApp and works a live queue in the app.",
    steps: [
      staffSignIn,
      { label: "Login code", href: PUB.STAFF_CODE },
      { label: "Today queue", href: NU.HOME },
      { label: "Acknowledge, call, resolve", href: NU.ALERT },
    ],
    also: [
      { label: "Patients", href: NU.PATIENTS },
      { label: "Add a patient at the clinic", href: NU.ADD_PATIENT },
      { label: "Accept an invitation", href: PUB.STAFF_INVITE },
    ],
  },
  {
    role: "Doctor",
    summary: "Steps in when an Urgent alert is not acknowledged in 10 minutes, a Review alert is still open at 11 am, or a nurse hands one over.",
    steps: [
      staffSignIn,
      { label: "Needs you", href: DR.HOME },
      { label: "Review and resolve", href: DR.ALERT },
      { label: "Change patient limits", href: DR.LIMITS },
    ],
  },
  {
    role: "Clinic admin",
    summary: "Runs the team and the rota. Sees patient codes only, never readings or symptoms.",
    steps: [
      staffSignIn,
      { label: "Team and invites", href: CA.HOME },
      { label: "On-call and holidays", href: CA.ON_CALL },
      { label: "Access requests and audit", href: CA.ACCESS },
    ],
  },
  {
    role: "Platform admin",
    summary: "The dev team. Keeps the system running. Patient codes only, unless the clinic approves time-limited access.",
    steps: [
      staffSignIn,
      { label: "System status", href: PA.HOME },
      { label: "Scenario tests", href: PA.TESTS },
    ],
  },
];
