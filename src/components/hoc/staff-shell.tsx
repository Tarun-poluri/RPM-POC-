import Link from "next/link";
import Header from "@/components/hoc/header";
import { PUBLIC_PATH } from "@/utils/constant";
import type { StaffShellProps } from "@/types/components/hoc-type";

/** Header and page frame shared by every signed-in staff role. No emergency footer. */
export default function StaffShell({ nav, user, badge, live, children }: StaffShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header product="Care" badge={badge} nav={nav} wide>
        {live && (
          <span className="inline-flex items-center gap-1.5 font-semibold text-ok-dark">
            <span className="size-[9px] rounded-full bg-ok" />
            Live
          </span>
        )}
        <span>
          <b>{user.name}</b> <span className="text-muted">· {user.role}</span>
        </span>
        <Link href={PUBLIC_PATH.STAFF_LOGIN}>Sign out</Link>
      </Header>
      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-[18px] px-7 pb-12 pt-7">
        {children}
      </main>
    </div>
  );
}
