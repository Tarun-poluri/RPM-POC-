import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import type { StepActionsProps } from "@/types/components/patient-type";

export default function StepActions({
  nextHref,
  nextLabel,
  backHref,
  backLabel = "Back",
}: StepActionsProps) {
  return (
    <div className="flex flex-col gap-3">
      <ButtonLink href={nextHref} size="lg">
        {nextLabel}
      </ButtonLink>
      {backHref && (
        <Link href={backHref} className="self-center text-base font-semibold">
          {backLabel}
        </Link>
      )}
    </div>
  );
}
