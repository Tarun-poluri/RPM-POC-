"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { reportStaffActivity, signOutStaff } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import { forError } from "@/utils/common-service";
import {
  PUBLIC_PATH,
  SESSION_ENDED_PARAM,
  SESSION_IDLE,
  STAFF_ACTIVITY_KEY,
  STAFF_ACTIVITY_PING_MS,
  STAFF_IDLE_LIMIT_MS,
} from "@/utils/constant";

const EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];
const CHECK_MS = 15 * 1000;

/**
 * Signs staff out after 30 minutes without activity in any tab (BR-78). Draws nothing.
 * The server applies the same limit, so a closed or sleeping screen is covered too.
 */
export default function StaffIdle() {
  const router = useRouter();
  const dispatch = useAppDispatch();

  useEffect(() => {
    let lastPing = Date.now();
    let isEnding = false;
    const lastActive = () => Number(localStorage.getItem(STAFF_ACTIVITY_KEY));
    const mark = () => localStorage.setItem(STAFF_ACTIVITY_KEY, String(Date.now()));

    const endIfIdle = async () => {
      if (isEnding || Date.now() - lastActive() < STAFF_IDLE_LIMIT_MS) {
        return isEnding;
      }
      isEnding = true;
      try {
        await dispatch(signOutStaff());
      } catch (error) {
        forError((error as Error).message);
      } finally {
        router.replace(`${PUBLIC_PATH.STAFF_LOGIN}?${SESSION_ENDED_PARAM}=${SESSION_IDLE}`);
      }
      return true;
    };

    const onActivity = async () => {
      // A screen woken after the limit is signed out, not revived.
      if (await endIfIdle()) {
        return;
      }
      mark();
      if (Date.now() - lastPing < STAFF_ACTIVITY_PING_MS) {
        return;
      }
      lastPing = Date.now();
      try {
        await dispatch(reportStaffActivity());
      } catch (error) {
        forError((error as Error).message);
      }
    };

    // Arriving on a staff screen counts as activity.
    mark();
    EVENTS.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));
    const timer = window.setInterval(endIfIdle, CHECK_MS);
    return () => {
      EVENTS.forEach((name) => window.removeEventListener(name, onActivity));
      window.clearInterval(timer);
    };
  }, [dispatch, router]);

  return null;
}
