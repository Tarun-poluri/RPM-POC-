import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import { PATIENT_PATH } from "@/utils/constant";

const NAV = [
  { label: "Home", href: PATIENT_PATH.HOME },
  { label: "Check-in", href: PATIENT_PATH.CHECKIN },
  { label: "Progress", href: PATIENT_PATH.PROGRESS },
  { label: "Profile", href: PATIENT_PATH.PROFILE },
];

interface PatientAppLayoutProps {
  readonly children: React.ReactNode;
}

const PatientAppLayout = ({ children }: PatientAppLayoutProps) => (
  <div className="flex min-h-screen flex-col">
    <Header product="check-in" nav={NAV} />
    <main className="flex-1">{children}</main>
    <Footer />
  </div>
);

export default PatientAppLayout;
