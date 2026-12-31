import type { NavItem } from "@/types/ui-type";

export interface HeaderProps {
  product: string;
  /** Role badge next to the brand. */
  badge?: string;
  nav?: NavItem[];
  /** Content aligned to the right. */
  children?: React.ReactNode;
  /** Narrow is used by patient screens, wide by staff screens. */
  wide?: boolean;
}

export interface StaffShellProps {
  nav: NavItem[];
  user: { name: string; role: string };
  badge?: string;
  /** Shows the "Live" indicator for screens that update by themselves. */
  live?: boolean;
  children: React.ReactNode;
}

export interface NotificationBellProps {
  /** Where the bell sits, which decides where its panel opens. */
  placement: "sidebar" | "header";
}
