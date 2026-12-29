import { cn } from "@/utils/class-names";
import type { NoticeProps } from "@/types/components/ui-type";

const TONES: Record<NoticeProps["tone"], string> = {
  info: "bg-info-soft",
  warning: "bg-review-soft",
  success: "bg-ok-soft text-ok-dark",
  danger: "bg-urgent-soft text-urgent-dark",
};

/** Tinted message box. */
export default function Notice({ tone, icon, children, role, className }: NoticeProps) {
  return (
    <div
      role={role}
      className={cn(
        "flex items-start gap-3.5 rounded-[14px] px-[18px] py-3.5 text-base leading-normal",
        TONES[tone],
        className,
      )}
    >
      {icon}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
