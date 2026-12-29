import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import { PATIENT } from "@/utils/mock-data/patient";

interface SetupLayoutProps {
  readonly children: React.ReactNode;
}

const SetupLayout = ({ children }: SetupLayoutProps) => (
  <div className="flex min-h-screen flex-col">
    <Header product="check-in">
      <span className="text-[15px] text-muted">Signed in · {PATIENT.phone}</span>
    </Header>
    <main className="flex-1">{children}</main>
    <Footer />
  </div>
);

export default SetupLayout;
