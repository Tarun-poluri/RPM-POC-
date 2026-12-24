import { cn } from "@/utils/class-names";
import type { Tone } from "@/types/ui-type";

interface ChipProps {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}

const TONES: Record<Tone, string> = {
  urgent: "bg-urgent text-white",
  review: "bg-review text-navy",
  gap: "bg-gap text-navy",
  ok: "bg-ok-soft text-ok-dark",
  info: "bg-info-soft text-info-dark",
};

export default function Chip({ tone, children, className }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-[11px] py-1 text-[13px] font-semibold",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
