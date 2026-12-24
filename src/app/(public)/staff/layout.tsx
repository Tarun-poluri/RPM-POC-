import Header from "@/components/hoc/header";

interface StaffAuthLayoutProps {
  readonly children: React.ReactNode;
}

const StaffAuthLayout = ({ children }: StaffAuthLayoutProps) => (
  <>
    <Header product="Care" wide>
      <span className="text-[15px] text-muted">For clinic staff</span>
    </Header>
    <main className="flex flex-1 flex-col items-center gap-5 px-6 pb-7 pt-16">{children}</main>
  </>
);

export default StaffAuthLayout;
