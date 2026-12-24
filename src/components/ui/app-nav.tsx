"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/class-names";
import type { NavItem } from "@/types/ui-type";

interface AppNavProps {
  label: string;
  items: NavItem[];
}

/** Highlights the item with the longest path matching the current URL. */
export default function AppNav({ label, items }: AppNavProps) {
  const pathname = usePathname();
  const active = items
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label={label} className="flex flex-wrap gap-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === active ? "page" : undefined}
          className={cn(
            "rounded-[10px] px-3.5 py-2 text-[15px] font-semibold no-underline hover:bg-line-soft",
            item.href === active ? "bg-info-soft text-navy" : "text-muted",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
