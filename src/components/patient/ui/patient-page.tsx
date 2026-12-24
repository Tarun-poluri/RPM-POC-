import { cn } from "@/utils/class-names";

interface PatientPageProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: React.ReactNode;
  /** Small print under the content. */
  footnote?: string;
  className?: string;
}

/** Single narrow column used by every patient screen. */
export default function PatientPage({
  children,
  title,
  subtitle,
  footnote,
  className,
}: PatientPageProps) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-[600px] flex-col gap-[18px] px-6 pb-14 pt-9",
        className,
      )}
    >
      {title && (
        <div>
          <h1 className="text-[34px] font-bold leading-[1.1]">{title}</h1>
          {subtitle && <p className="mt-1.5 text-[17px] leading-[1.45] text-muted">{subtitle}</p>}
        </div>
      )}
      {children}
      {footnote && <p className="text-[13px] text-muted">{footnote}</p>}
    </div>
  );
}
