import { cn } from "@/utils/class-names";

interface ChoiceRowProps extends React.InputHTMLAttributes<HTMLInputElement> {
  type: "radio" | "checkbox";
  label: string;
  description?: string;
  className?: string;
}

/** Plain one-line radio or checkbox. */
export default function ChoiceRow({ label, description, className, ...props }: ChoiceRowProps) {
  return (
    <label className={cn("flex items-start gap-2.5 py-[7px] text-[15px] leading-snug", className)}>
      <input className="mt-px size-5 flex-none accent-navy" {...props} />
      <span>
        {label}
        {description && <span className="block text-[13px] text-muted">{description}</span>}
      </span>
    </label>
  );
}
