import type { BaselineStatusProps } from "@/types/components/staff-type";
import { NO_DATA } from "@/utils/constant";

/** Whether there is a baseline yet, and how much recent watch data there is for one. */
export default function BaselineStatus({ validDays, windowDays, isActive }: BaselineStatusProps) {
  if (!isActive && !validDays) {
    return <span>{NO_DATA}</span>;
  }
  return (
    <span>
      {isActive ? "Baseline active" : "Baseline building"}: {validDays} of {windowDays}
    </span>
  );
}
