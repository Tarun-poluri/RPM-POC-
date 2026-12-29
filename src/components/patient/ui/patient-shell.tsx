"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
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

/** Header, navigation and footer of the main patient screens. */
export default function PatientShell({ children }: ChildrenProps) {
  const pathname = usePathname();
  if (WITHOUT_NAV.includes(pathname)) return children;

  return (
    <div className="flex min-h-screen flex-col">
      <Header product="check-in" nav={NAV} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
