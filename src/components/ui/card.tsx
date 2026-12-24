import { cn } from "@/utils/class-names";

interface CardProps {
  children: React.ReactNode;
  /** Optional heading shown at the top. */
  title?: React.ReactNode;
  /** Content aligned to the right of the title. */
  aside?: React.ReactNode;
  /** Removes padding so tables and rows can reach the edges. */
  flush?: boolean;
  className?: string;
}

export default function Card({ children, title, aside, flush, className }: CardProps) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-2xl border border-line bg-white",
        flush ? "overflow-x-auto" : "p-6",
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
