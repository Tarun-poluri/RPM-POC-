import { cn } from "@/utils/class-names";
import type { DayStatus } from "@/utils/mock-data/patient";

interface CheckinCalendarProps {
  days: { day: number; status: DayStatus }[];
}

const STATUSES: Record<DayStatus, { label: string; className: string }> = {
  same: { label: "Breathing same as usual", className: "bg-navy text-white" },
  worse: { label: "Worse", className: "bg-review text-navy" },
  missed: { label: "Missed", className: "border-2 border-dashed border-dash bg-white text-muted" },
};

export default function CheckinCalendar({ days }: CheckinCalendarProps) {
  return (
    <>
      <ol className="grid grid-cols-7 gap-1.5">
        {days.map(({ day, status }) => (
          <li
            key={day}
            title={STATUSES[status].label}
            className={cn(
              "flex h-11 items-center justify-center rounded-[10px] text-[15px] font-bold",
              STATUSES[status].className,
            )}
          >
            {day}
            <span className="sr-only">: {STATUSES[status].label}</span>
          </li>
        ))}
      </ol>
      <ul className="flex flex-wrap gap-x-[18px] gap-y-2 text-sm text-muted">
        {Object.values(STATUSES).map((status) => (
          <li key={status.label} className="flex items-center gap-1.5">
            <span className={cn("size-3.5 rounded", status.className)} />
            {status.label}
          </li>
        ))}
      </ul>
    </>
  );
}
