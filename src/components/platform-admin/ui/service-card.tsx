import Chip from "@/components/ui/chip";
import type { ServiceCardProps } from "@/types/components/platform-admin-type";
import type { Tone } from "@/types/ui-type";
import { cn } from "@/utils/class-names";

const TONES: Record<ServiceCardProps["state"], Tone> = { ok: "ok", test: "info", look: "review" };

export default function ServiceCard({ name, state, status, detail }: ServiceCardProps) {
  return (
    <section
      aria-label={name}
      className={cn(
        "flex flex-col gap-1.5 rounded-[14px] border bg-white px-[18px] py-4",
        state === "look" ? "border-review-line" : "border-line",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">{name}</h2>
        <Chip tone={TONES[state]}>{status}</Chip>
      </div>
      <p className="text-sm leading-snug text-muted">{detail}</p>
    </section>
  );
}
