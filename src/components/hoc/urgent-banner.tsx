"use client";

import Link from "next/link";
import { useAppSelector } from "@/store/hooks";

/** Unread urgent alerts, on every nurse and doctor screen. The bell loads them; this draws nothing without one. */
export default function UrgentBanner() {
  const data = useAppSelector((state) => state.notification.notifications);
  const urgent = (data?.items ?? []).filter((item) => !item.isRead && item.tone === "urgent");
  if (!urgent.length) {
    return null;
  }

  return (
    <section
      aria-label="Urgent alerts"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[14px] border border-urgent bg-white px-[18px] py-3 text-urgent-dark"
    >
      <b role="status" className="flex-1">
        {urgent.length === 1 ? "1 unread urgent alert" : `${urgent.length} unread urgent alerts`}
      </b>
      {urgent[0].href && (
        <Link href={urgent[0].href} className="font-semibold">
          Open the newest
        </Link>
      )}
    </section>
  );
}
