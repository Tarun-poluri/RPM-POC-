import { cn } from "@/utils/class-names";
import type { BrandProps } from "@/types/components/ui-type";

export default function Brand({ product, inverted }: BrandProps) {
  return (
    <div className="text-xl font-bold">
      RPM <span className={cn("font-medium", inverted ? "text-sky" : "text-accent")}>{product}</span>
    </div>
  );
}
