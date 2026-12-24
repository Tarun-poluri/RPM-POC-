import AppNav from "@/components/ui/app-nav";
import Brand from "@/components/ui/brand";
import Chip from "@/components/ui/chip";
import { cn } from "@/utils/class-names";
import type { NavItem } from "@/types/ui-type";

interface HeaderProps {
  product: string;
  /** Role badge next to the brand. */
  badge?: string;
  nav?: NavItem[];
  /** Content aligned to the right. */
  children?: React.ReactNode;
  /** Narrow is used by patient screens, wide by staff screens. */
  wide?: boolean;
}

const Header = ({ product, badge, nav, children, wide }: HeaderProps) => (
  <header className="border-b border-line bg-white">
    <div
      className={cn(
        "mx-auto flex flex-wrap items-center gap-x-6 gap-y-2.5 py-3",
        wide ? "max-w-[1240px] px-7" : "max-w-[1080px] px-6",
      )}
    >
      <div className="flex items-center gap-2">
        <Brand product={product} />
        {badge && <Chip tone="gap">{badge}</Chip>}
      </div>
      {nav && <AppNav label="Main" items={nav} />}
      <div className="ml-auto flex flex-wrap items-center gap-3.5 text-sm">{children}</div>
    </div>
  </header>
);

export default Header;
