import { cn } from "@/utils/class-names";

interface StepProgressProps {
  step: number;
  total: number;
  label: string;
}

export default function StepProgress({ step, total, label }: StepProgressProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex justify-between gap-3 text-[15px]">
        <b>
          Step {step} of {total}
        </b>
        <span className="text-muted">{label}</span>
      </div>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={cn("h-1.5 flex-1 rounded-sm", index < step ? "bg-navy" : "bg-gap")} />
        ))}
      </div>
    </div>
  );
}
