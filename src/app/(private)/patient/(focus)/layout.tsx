import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";

interface FocusLayoutProps {
  readonly children: React.ReactNode;
}

/** No navigation, so nothing distracts from the emergency actions. */
const FocusLayout = ({ children }: FocusLayoutProps) => (
  <div className="flex min-h-screen flex-col bg-urgent-soft/50">
    <Header product="check-in" />
    <main className="flex-1">{children}</main>
    <Footer />
  </div>
);

export default FocusLayout;
