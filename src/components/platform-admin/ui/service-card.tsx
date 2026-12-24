import Chip from "@/components/ui/chip";
import { cn } from "@/utils/class-names";
import type { Service } from "@/utils/mock-data/admin";

export default function ServiceCard({ name, status, detail, needsLook }: Service) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-[14px] border bg-white px-[18px] py-4",
        needsLook ? "border-review-line" : "border-line",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <b>{name}</b>
        <Chip tone={needsLook ? "review" : "ok"}>{status}</Chip>
      </div>
      <p className="text-sm leading-snug text-muted">{detail}</p>
    </div>
  );
}
