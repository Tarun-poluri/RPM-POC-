import { cn } from "@/utils/class-names";

interface OptionCardProps extends React.InputHTMLAttributes<HTMLInputElement> {
  type: "radio" | "checkbox";
  label: React.ReactNode;
  /** Second line under the label. */
  description?: string;
  /** Highlights in red when selected. */
  danger?: boolean;
  compact?: boolean;
}

/** Large tappable radio or checkbox. The selected style follows the input state. */
export default function OptionCard({
  label,
  description,
  danger,
  compact,
  ...props
}: OptionCardProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3.5 rounded-[14px] border-[1.5px] border-field bg-white px-4 font-semibold",
        compact ? "min-h-12 py-2 text-base" : "min-h-[58px] py-2.5 text-lg",
        description ? "items-start py-4" : "items-center",
        danger
          ? "has-checked:border-urgent has-checked:bg-urgent-soft has-checked:text-urgent-dark has-checked:shadow-[inset_0_0_0_1px_var(--color-urgent)]"
          : "has-checked:border-navy has-checked:bg-info-soft has-checked:shadow-[inset_0_0_0_1px_var(--color-navy)]",
      )}
    >
      <input className={cn("size-[22px] flex-none accent-navy", description && "mt-0.5")} {...props} />
      <span className="flex flex-col gap-0.5">
        {label}
        {description && <span className="text-[15px] font-normal text-muted">{description}</span>}
      </span>
    </label>
  );
}
