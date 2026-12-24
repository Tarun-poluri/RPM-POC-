import { cn } from "@/utils/class-names";

interface NoticeProps {
  tone: "info" | "warning" | "success" | "danger";
  icon?: React.ReactNode;
  children: React.ReactNode;
  role?: "status" | "alert";
  className?: string;
}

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
