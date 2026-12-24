interface FieldGroupProps {
  legend: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Layout of the options. Defaults to a single column. */
  itemsClassName?: string;
}

/** Fieldset with a heading-style legend. */
export default function FieldGroup({
  legend,
  children,
  className,
  itemsClassName = "flex flex-col gap-2.5",
}: FieldGroupProps) {
  return (
    <fieldset className={className}>
      <legend className="mb-3.5 text-lg font-bold leading-snug">{legend}</legend>
      <div className={itemsClassName}>{children}</div>
    </fieldset>
  );
}
