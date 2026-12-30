import { cn } from "@/utils/class-names";
import type { CardProps } from "@/types/components/ui-type";

export default function Card({ children, title, aside, flush, className }: CardProps) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-2xl border border-line bg-white",
        flush ? "relative overflow-x-auto" : "p-6",
        className,
      )}
    >
      {title && (
        <div className={cn("flex items-baseline justify-between gap-2.5", flush && "px-5 py-4")}>
          <h2 className="text-lg font-bold">{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}
