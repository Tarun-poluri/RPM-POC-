import { cn } from "@/utils/class-names";
import type { PatientPageProps } from "@/types/components/patient-type";

/** Page frame of the patient screens. `narrow` is for a single message, such as a confirmation. */
export default function PatientPage({
  children,
  title,
  subtitle,
  footnote,
  narrow,
  className,
}: PatientPageProps) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-5 px-6 pb-14 pt-9 lg:px-10",
        narrow ? "max-w-[720px]" : "max-w-[1200px]",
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
