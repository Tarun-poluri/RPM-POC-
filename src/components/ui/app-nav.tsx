"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/class-names";
import type { AppNavProps } from "@/types/components/ui-type";

/** Highlights the item with the longest path matching the current URL. */
export default function AppNav({ label, items, className, inverted }: AppNavProps) {
  const pathname = usePathname();
  const active = items
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label={label} className={cn("flex flex-wrap gap-1", className)}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === active ? "page" : undefined}
          className={cn(
            "flex-none whitespace-nowrap rounded-[10px] px-2.5 py-2 sm:px-3.5 text-[15px] font-semibold no-underline",
            inverted
              ? item.href === active
                ? "bg-white text-navy"
                : "text-white hover:bg-white/15"
              : cn("hover:bg-line-soft", item.href === active ? "bg-info-soft text-navy" : "text-muted"),
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
