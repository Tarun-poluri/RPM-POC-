import Chip from "@/components/ui/chip";
import type { LinkStatusProps } from "@/types/components/staff-type";

export default function LinkStatus({ isLinked }: LinkStatusProps) {
  return <Chip tone={isLinked ? "ok" : "gap"}>{isLinked ? "Linked" : "Not linked"}</Chip>;
}
