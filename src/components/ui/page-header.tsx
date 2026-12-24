import { cn } from "@/utils/class-names";

interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  /** Button or status shown on the right. */
  action?: React.ReactNode;
  className?: string;
}

export default function PageHeader({ title, subtitle, action, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-3", className)}>
      <div>
        <h1 className="text-[32px] font-bold leading-[1.1]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-base leading-[1.45] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
