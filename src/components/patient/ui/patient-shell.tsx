"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/hoc/footer";
import AppSidebar from "@/components/ui/app-sidebar";
import SignOutButton from "@/components/patient/ui/sign-out-button";
import { PATIENT_PATH } from "@/utils/constant";
import type { ChildrenProps } from "@/types/components/common-type";

const NAV = [
  { label: "Home", href: PATIENT_PATH.HOME },
  { label: "Check-in", href: PATIENT_PATH.CHECKIN },
  { label: "Progress", href: PATIENT_PATH.PROGRESS },
  { label: "Profile", href: PATIENT_PATH.PROFILE },
];

/** Screens without the navigation: the setup steps and "call now" have their own layouts. */
const WITHOUT_NAV = [
  PATIENT_PATH.CONSENT,
  PATIENT_PATH.DETAILS,
  PATIENT_PATH.HEALTH,
  PATIENT_PATH.WATCH,
  PATIENT_PATH.CALL_NOW,
];

/** Sidebar and emergency footer of the patient screens. */
export function PatientFrame({ children }: ChildrenProps) {
  return (
    <AppSidebar product="check-in" items={NAV} account={<SignOutButton />}>
      <main className="flex-1">{children}</main>
      <Footer />
    </AppSidebar>
  );
}

/** Gives the main patient screens their sidebar. */
export default function PatientShell({ children }: ChildrenProps) {
  const pathname = usePathname();
  if (WITHOUT_NAV.includes(pathname)) {
    return children;
  }

  return <PatientFrame>{children}</PatientFrame>;
}
