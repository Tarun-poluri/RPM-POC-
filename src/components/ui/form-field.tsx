import { useId } from "react";
import PasswordInput from "@/components/ui/password-input";
import { cn } from "@/utils/class-names";
import type { FieldProps, InlineSelectProps } from "@/types/components/ui-type";

const CONTROL =
  "block min-h-[50px] w-full rounded-xl border-[1.5px] border-field bg-white px-3.5 text-[17px] text-navy [&[readonly]]:bg-surface focus:border-accent focus:outline-3 focus:outline-sky";

function FieldShell({
  id,
  label,
  hint,
  children,
}: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-2 block text-[15px] font-semibold">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-sm leading-[1.45] text-muted">{hint}</p>}
    </div>
  );
}

export function TextField({
  label,
  hint,
  className,
  prefix,
  ...props
}: FieldProps & { prefix?: React.ReactNode } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix">) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint}>
      <div className="flex gap-2">
        {prefix && (
          <span className={cn(CONTROL, "flex w-auto! min-w-[72px] flex-none items-center justify-center bg-surface!")}>
            {prefix}
          </span>
        )}
        {props.type === "password" ? (
          <PasswordInput id={id} className={cn(CONTROL, className)} {...props} />
        ) : (
          <input id={id} className={cn(CONTROL, className)} {...props} />
        )}
      </div>
    </FieldShell>
  );
}

export function SelectField({
  label,
  hint,
  options,
  ...props
}: FieldProps & { options: string[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint}>
      <select id={id} className={CONTROL} {...props}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  hint,
  ...props
}: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint}>
      <textarea
        id={id}
        rows={2}
        className={cn(CONTROL, "min-h-[72px] py-2.5 text-[15px]")}
        {...props}
      />
    </FieldShell>
  );
}

/** Compact select for table cells. Needs an `aria-label`. */
export function InlineSelect({
  options,
  invalid,
  className,
  ...props
}: InlineSelectProps) {
  return (
    <select
      className={cn(CONTROL, "min-h-[42px]! text-[15px]!", invalid && "border-urgent", className)}
      {...props}
    >
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}

/** Compact input without a visible label. Needs an `aria-label`. */
export function InlineInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(CONTROL, "min-h-[42px]! text-[15px]!", className)} {...props} />;
}
