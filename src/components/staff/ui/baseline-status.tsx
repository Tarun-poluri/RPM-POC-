import type { BaselineStatusProps } from "@/types/components/staff-type";
import { BASELINE } from "@/utils/constant";

/** Whether there is a baseline yet, and how much recent watch data there is for one. */
export default function BaselineStatus({ validDays, isActive }: BaselineStatusProps) {
  return (
    <span>
      {isActive ? "Baseline active" : "Baseline building"}: {validDays} of {BASELINE.WINDOW}
    </span>
  );
}
