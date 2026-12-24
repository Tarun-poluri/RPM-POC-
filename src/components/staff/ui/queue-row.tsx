import { ButtonLink } from "@/components/ui/button";
import Chip from "@/components/ui/chip";
import type { QueueItem } from "@/utils/mock-data/staff";

interface QueueRowProps {
  item: QueueItem;
}

export default function QueueRow({ item }: QueueRowProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5 border-t border-line-soft px-5 py-4">
      {item.chip && <Chip tone={item.chip.tone}>{item.chip.label}</Chip>}
      <div className="min-w-0 flex-[0_0_200px]">
        <b className="block">{item.name}</b>
        <span className="text-sm text-muted">{item.meta}</span>
      </div>
      <div className="min-w-0 flex-[1_1_260px] text-[15px] leading-[1.45]">
        {item.reason}
        {item.detail && <span className="mt-0.5 block text-sm text-muted">{item.detail}</span>}
      </div>
      {item.status && (
        <div className="flex-[0_0_230px] text-sm leading-snug text-muted">{item.status}</div>
      )}
      <ButtonLink href={item.action.href} variant={item.action.variant} size="sm">
        {item.action.label}
      </ButtonLink>
    </div>
  );
}
