import type { BaselineStatusProps } from "@/types/components/staff-type";
import { BASELINE } from "@/utils/constant";

/** How much watch data there is to compare against. */
export default function BaselineStatus({ validDays }: BaselineStatusProps) {
  return (
    <span>
      {validDays < BASELINE.MIN_DAYS ? "Baseline building" : "Baseline ready"}: {validDays} of {BASELINE.WINDOW}
    </span>
  );
}
