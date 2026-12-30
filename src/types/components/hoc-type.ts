import type { NotificationData } from "@/types/notification-type";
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
  /** In-app alert notices, for nurses and doctors. */
  notifications?: NotificationData;
  children: React.ReactNode;
}

export interface StaffNotificationsProps {
  /** Read with the page; the screen keeps it current. */
  initialData: NotificationData;
}
