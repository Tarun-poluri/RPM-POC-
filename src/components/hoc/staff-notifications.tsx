"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { loadNotifications, markNotificationsRead } from "@/store/actions/notification-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { forError } from "@/utils/common-service";
import { DOCTOR_PATH, NOTIFICATION_REFRESH_MS, NURSE_PATH, patientPath } from "@/utils/constant";
import { cn } from "@/utils/class-names";
import { newest } from "@/utils/newest";
import { ROLE_ROUTES } from "@/utils/roles";
import type { StaffNotificationsProps } from "@/types/components/hoc-type";

/** Unread alert notices, on every nurse and doctor screen. Draws nothing when there are none. */
export default function StaffNotifications({ initialData }: StaffNotificationsProps) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const stored = useAppSelector((state) => state.notification.notifications);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { items, unread } = newest(stored, initialData);
  const patients = pathname.startsWith(`${ROLE_ROUTES.doctor.root}/`) ? DOCTOR_PATH.PATIENTS : NURSE_PATH.PATIENTS;

  // New alerts appear without a reload. Reading them is not counted as activity (BR-78).
  useEffect(() => {
    const timer = window.setInterval(async () => {
      try {
        await dispatch(loadNotifications());
      } catch (error) {
        forError((error as Error).message);
      }
    }, NOTIFICATION_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [dispatch]);

  const markRead = async () => {
    setIsLoading(true);
    try {
      await dispatch(markNotificationsRead(items.map((item) => item.id)));
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!unread) {
    return null;
  }
  const isUrgent = items.some((item) => item.level === "urgent");

  return (
    <section
      aria-label="Alert notifications"
      className={cn(
        "rounded-[14px] border px-[18px] py-3",
        isUrgent ? "border-urgent bg-white text-urgent-dark" : "border-line bg-white",
      )}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <b role="status" className="flex-1">
          {unread === 1 ? "1 new alert notification" : `${unread} new alert notifications`}
        </b>
        <Button variant="ghost" size="sm" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? "Hide" : "Show"}
        </Button>
        {isOpen && (
          <Button variant="ghost" size="sm" disabled={isLoading} onClick={markRead}>
            {isLoading ? "Please wait…" : "Mark as read"}
          </Button>
        )}
      </div>
      {isOpen && (
        <ul className="mt-2 divide-y divide-line text-[15px] text-navy">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="flex-1">{item.text}</span>
              <span className="text-[13px] text-muted">{item.at}</span>
              {item.patientId && <Link href={patientPath(patients, item.patientId)}>Open patient</Link>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
