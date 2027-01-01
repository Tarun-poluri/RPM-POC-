"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { getWatchToday } from "@/store/actions/patient-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { forError } from "@/utils/common-service";
import { NO_DATA, WATCH_REFRESH_MS } from "@/utils/constant";
import { formatTime } from "@/utils/format";
import type { WatchReading } from "@/types/patient-type";

const reading = (value: WatchReading | null, unit: string) =>
  value ? `${value.value} ${unit} at ${formatTime(value.at)}` : NO_DATA;

/** Today's values from the watch's health app, asked for again every minute. Display only. */
export default function WatchToday() {
  const today = useAppSelector((state) => state.patient.watchToday);
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);

  /** `quiet` for the timed refresh, so a passing failure doesn't stack up messages. */
  const load = useCallback(
    async (quiet: boolean) => {
      try {
        const res = await dispatch(getWatchToday());
        if (!res.success && !quiet) {
          forError(res.message);
        }
      } catch (error) {
        if (!quiet) {
          forError((error as Error).message);
        }
      }
    },
    [dispatch],
  );

  useEffect(() => {
    void load(false);
    const timer = setInterval(() => void load(true), WATCH_REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const refresh = async () => {
    setIsLoading(true);
    await load(false);
    setIsLoading(false);
  };

  const rows = [
    ["Heart rate", reading(today?.heartRate ?? null, "bpm")],
    ["SpO2", reading(today?.spo2 ?? null, "%")],
    ["Steps", today?.steps ? today.steps.toLocaleString("en-IN") : NO_DATA],
    ["Sleep", today?.sleepMinutes ? `${Math.floor(today.sleepMinutes / 60)} h ${today.sleepMinutes % 60} min` : NO_DATA],
  ];

  return (
    <Card title="From your watch today">
      <ul className="mt-2 divide-y divide-line-soft">
        {rows.map(([label, value]) => (
          <li key={label} className="flex justify-between gap-3 py-3">
            <span>{label}</span>
            <b className="text-right">{value}</b>
          </li>
        ))}
      </ul>
      <p className="my-3 text-sm text-muted">
        Open your watch app and ROOK App on your phone to send newer readings. Your watch is not a medical device.
      </p>
      <Button variant="ghost" size="sm" onClick={refresh} disabled={isLoading}>
        {isLoading ? "Please wait…" : "Refresh"}
      </Button>
    </Card>
  );
}
