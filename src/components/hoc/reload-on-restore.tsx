"use client";

import { useEffect } from "react";

/**
 * A page the browser brings back from its cache (the Back button) is loaded again, so the server checks
 * the session before anything private stays on screen. Draws nothing.
 */
export default function ReloadOnRestore() {
  useEffect(() => {
    const reload = (event: PageTransitionEvent) => {
      if (event.persisted) {
        window.location.reload();
      }
    };
    window.addEventListener("pageshow", reload);
    return () => window.removeEventListener("pageshow", reload);
  }, []);

  return null;
}
