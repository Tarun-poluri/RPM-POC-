interface PublicLayoutProps {
  readonly children: React.ReactNode;
}

const PublicLayout = ({ children }: PublicLayoutProps) => (
  <div className="flex min-h-screen flex-col">{children}</div>
);

export default PublicLayout;
