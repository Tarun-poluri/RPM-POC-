import Link from "next/link";
import { cn } from "@/utils/class-names";

export type ButtonVariant = "primary" | "ghost" | "danger" | "sky" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

interface ButtonStyleProps {
  /** Colour style. */
  variant?: ButtonVariant;
  /** `lg` is full width. */
  size?: ButtonSize;
  className?: string;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-navy text-white hover:bg-navy-hover",
  ghost: "border-[1.5px] border-field bg-white text-navy hover:bg-line-soft",
  danger: "bg-urgent text-white hover:bg-urgent-hover",
  sky: "bg-sky text-navy hover:bg-sky-hover",
  inverse: "bg-white text-urgent-dark",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-[38px] rounded-[10px] px-3.5 text-sm",
  md: "min-h-12 rounded-xl px-[22px] text-base",
  lg: "min-h-14 w-full rounded-[14px] px-[22px] text-lg",
};

const buttonClass = ({ variant = "primary", size = "md", className }: ButtonStyleProps) =>
  cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold no-underline",
    "disabled:cursor-not-allowed disabled:bg-field disabled:text-muted",
    VARIANTS[variant],
    SIZES[size],
    className,
  );

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ButtonStyleProps & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />;
}

/** A link that looks like a button. `tel:` links render as a plain anchor. */
export function ButtonLink({
  variant,
  size,
  className,
  href,
  children,
}: ButtonStyleProps & { href: string; children: React.ReactNode }) {
  const classes = buttonClass({ variant, size, className });
  if (href.startsWith("tel:")) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}

/** A button styled as inline link text, for actions that do not navigate. */
export function TextButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn("text-left font-semibold text-link underline", className)}
      {...props}
    />
  );
}
