import AppNav from "@/components/ui/app-nav";
import Brand from "@/components/ui/brand";
import Chip from "@/components/ui/chip";
import type { AppSidebarProps } from "@/types/components/ui-type";

/**
 * The navigation of every module: a side menu on a wide screen, a top bar on a narrow one.
 * `account` sits at the bottom of the menu.
 */
export default function AppSidebar({ product, badge, items, account, children }: AppSidebarProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-b border-line bg-white px-6 py-3 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:flex-none lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-7 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
        <div className="flex items-center gap-2 lg:px-3.5">
          <Brand product={product} />
          {badge && <Chip tone="gap">{badge}</Chip>}
        </div>
        <AppNav label="Main" items={items} className="lg:flex-col" />
        {account && (
          <div className="ml-auto flex flex-wrap items-center gap-3 text-sm lg:ml-0 lg:mt-auto lg:flex-col lg:items-start lg:px-3.5">
            {account}
          </div>
        )}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
