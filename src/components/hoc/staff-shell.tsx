import StaffIdle from "@/components/hoc/staff-idle";
import StaffNotifications from "@/components/hoc/staff-notifications";
import StaffSignOut from "@/components/hoc/staff-sign-out";
import AppSidebar from "@/components/ui/app-sidebar";
import type { StaffShellProps } from "@/types/components/hoc-type";

/** Sidebar and page frame shared by every signed-in staff role. No emergency footer. */
export default function StaffShell({ nav, user, badge, live, notifications, children }: StaffShellProps) {
  return (
    <AppSidebar
      product="Care"
      badge={badge}
      items={nav}
      account={
        <>
          {live && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <span className="size-[9px] rounded-full bg-[#4ade80]" />
              Live
            </span>
          )}
          <span>
            <b>{user.name}</b> <span className="text-white/80">· {user.role}</span>
          </span>
          <StaffSignOut />
        </>
      }
    >
      <StaffIdle />
      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-[18px] px-7 pb-12 pt-7">
        {notifications && <StaffNotifications initialData={notifications} />}
        {children}
      </main>
    </AppSidebar>
  );
}
