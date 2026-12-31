"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TextButton } from "@/components/ui/button";
import { loadNotifications, markNotificationsRead } from "@/store/actions/notification-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { cn } from "@/utils/class-names";
import { forError } from "@/utils/common-service";
import { NOTIFICATION_REFRESH_MS } from "@/utils/constant";
import type { NotificationBellProps } from "@/types/components/hoc-type";

/** Beside the side menu on a wide screen, or under the top bar; across the screen when narrow. */
const PLACEMENT = {
  sidebar: "lg:left-64 lg:right-auto lg:top-4 lg:w-[400px]",
  header: "sm:left-auto sm:right-4 sm:w-[400px]",
};

/** The signed-in user's notices: a bell with the unread count, and the list it opens. */
export default function NotificationBell({ placement }: NotificationBellProps) {
  const dispatch = useAppDispatch();
  const data = useAppSelector((state) => state.notification.notifications);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];
  const isUrgent = items.some((item) => !item.isRead && item.tone === "urgent");

  // New notices appear without a reload. Reading them is not counted as activity (BR-78).
  useEffect(() => {
    const load = async () => {
      try {
        await dispatch(loadNotifications());
      } catch (error) {
        forError((error as Error).message);
      } finally {
        setIsLoading(false);
      }
    };
    load();
    const timer = window.setInterval(load, NOTIFICATION_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [dispatch]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [isOpen]);

  const markRead = async (choice: { ids: string[] } | { all: true }) => {
    setIsSaving(true);
    try {
      await dispatch(markNotificationsRead(choice));
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsSaving(false);
    }
  };

  const open = async (id: string, isRead: boolean) => {
    setIsOpen(false);
    if (!isRead) {
      await markRead({ ids: [id] });
    }
  };

  return (
    <div ref={root}>
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "relative inline-flex size-10 items-center justify-center rounded-[10px]",
          placement === "sidebar" ? "text-white hover:bg-white/15" : "text-navy hover:bg-line-soft",
        )}
      >
        <Bell aria-hidden className="size-[22px]" />
        {unread > 0 && (
          <span
            aria-hidden
            className={cn(
              "absolute right-0 top-0 min-w-[18px] rounded-full px-1 text-center text-[11px] font-bold leading-[18px]",
              isUrgent ? "bg-urgent text-white" : "bg-sky text-navy",
            )}
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications"
          className={cn(
            "fixed inset-x-2 top-16 z-50 flex max-h-[min(70vh,34rem)] flex-col rounded-[14px] border border-line",
            "bg-white text-navy shadow-xl",
            PLACEMENT[placement],
          )}
        >
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <b className="flex-1 text-base">Notifications</b>
            {unread > 0 && (
              <TextButton className="text-sm" disabled={isSaving} onClick={() => markRead({ all: true })}>
                {isSaving ? "Please wait…" : "Mark all as read"}
              </TextButton>
            )}
          </div>
          {!items.length && (
            <p className="px-4 py-6 text-center text-[15px] text-muted">{isLoading ? "Loading…" : "No data found"}</p>
          )}
          <ul className="divide-y divide-line overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className={cn("px-4 py-3 text-[15px]", !item.isRead && "bg-info-soft")}>
                <p className={cn(!item.isRead && "font-semibold", item.tone === "urgent" && "text-urgent-dark")}>
                  {!item.isRead && <span className="sr-only">Unread: </span>}
                  {item.text}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                  <span className="flex-1 text-muted">{item.at}</span>
                  {item.href && (
                    <Link href={item.href} className="font-semibold" onClick={() => open(item.id, item.isRead)}>
                      Open
                    </Link>
                  )}
                  {!item.isRead && (
                    <TextButton disabled={isSaving} onClick={() => markRead({ ids: [item.id] })}>
                      Mark as read
                    </TextButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
