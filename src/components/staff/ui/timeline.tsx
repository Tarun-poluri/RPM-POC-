import { cn } from "@/utils/class-names";

export type TimelineEvent = {
  time: string;
  text: string;
  tone: "urgent" | "review" | "ok";
};

interface TimelineProps {
  events: TimelineEvent[];
}

const DOTS = { urgent: "bg-urgent", review: "bg-review", ok: "bg-ok" };

export default function Timeline({ events }: TimelineProps) {
  return (
    <ol className="mt-3 flex flex-col gap-3">
      {events.map((event) => (
        <li key={event.time} className="flex gap-3 text-sm leading-[1.45]">
          <span className={cn("mt-1.5 size-2.5 flex-none rounded-full", DOTS[event.tone])} />
          <span>
            <b>{event.time}</b> {event.text}
          </span>
        </li>
      ))}
    </ol>
  );
}
