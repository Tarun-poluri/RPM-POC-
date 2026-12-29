import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import type { ChildrenProps } from "@/types/components/common-type";

/** No navigation, so nothing distracts from the emergency actions. */
export default function FocusLayout({ children }: ChildrenProps) {
  return (
    <div className="flex min-h-screen flex-col bg-urgent-soft/50">
      <Header product="check-in" />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
