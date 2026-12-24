import Link from "next/link";
import Chip from "@/components/ui/chip";
import type { Tone } from "@/types/ui-type";

interface AlertLayoutProps {
  backHref: string;
  tone: Tone;
  severity: string;
  name: string;
  meta: string;
  /** Left column: why the alert fired and its context. */
  children: React.ReactNode;
  /** Right column: status and actions. */
  aside: React.ReactNode;
  footnote: string;
}

export default function AlertLayout({
  backHref,
  tone,
  severity,
  name,
  meta,
  children,
  aside,
  footnote,
}: AlertLayoutProps) {
  return (
    <>
      <Link href={backHref} className="text-[15px] font-semibold">
        ← Today
      </Link>
      <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5">
        <Chip tone={tone} className="text-sm!">
          {severity}
        </Chip>
        <h1 className="text-[30px] font-bold leading-[1.1]">{name}</h1>
        <span className="text-muted">{meta}</span>
      </div>
      <div className="flex flex-wrap items-start gap-[18px]">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-[18px]">{children}</div>
        <aside className="flex min-w-0 flex-[1_1_360px] flex-col gap-[18px]">{aside}</aside>
      </div>
      <p className="text-[13px] text-muted">{footnote}</p>
    </>
  );
}
