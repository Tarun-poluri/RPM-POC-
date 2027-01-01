"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { getWatchToday } from "@/store/actions/patient-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { forError } from "@/utils/common-service";
import { NO_DATA, WATCH_REFRESH_MS } from "@/utils/constant";
import { formatTime } from "@/utils/format";
import type { WatchActivity, WatchReading, WatchToday as Readings } from "@/types/patient-type";

const reading = (value: WatchReading | null, unit: string) =>
  value ? `${value.value} ${unit} at ${formatTime(value.at)}` : NO_DATA;

const duration = (minutes: number) => `${Math.floor(minutes / 60)} h ${minutes % 60} min`;

const number = (value: number | null | undefined, unit = "") =>
  value ? `${value.toLocaleString("en-IN")}${unit}` : NO_DATA;

const activityRows = (activity: WatchActivity | undefined) => [
  ["Steps", number(activity?.steps)],
  ["Distance", number(activity?.distanceKm, " km")],
  ["Active calories", number(activity?.activeCalories, " kcal")],
];

function sleepRows(sleep: Readings["sleep"] | undefined) {
  if (!sleep) {
    return [["Sleep", NO_DATA]];
  }
  const parts = [
    ["Time in bed", sleep.inBed],
    ["Deep sleep", sleep.deep],
    ["Light sleep", sleep.light],
    ["REM sleep", sleep.rem],
  ] as const;
  return [
    ["Asleep", duration(sleep.asleep)],
    ...parts.flatMap(([label, value]) => (value ? [[label, duration(value)]] : [])),
  ];
}

/** What the watch's health app has sent, asked for again every minute. Display only. */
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

  const range = today?.heartRange;
  const groups = [
    {
      title: "Today",
      rows: [
        ["Heart rate", reading(today?.heartRate ?? null, "bpm")],
        ["Lowest and highest", range ? `${range.min} to ${range.max} bpm` : NO_DATA],
        ["SpO2", reading(today?.spo2 ?? null, "%")],
        ...activityRows(today?.today),
      ],
    },
    { title: "Last night", rows: sleepRows(today?.sleep) },
    { title: "Yesterday", rows: activityRows(today?.yesterday) },
  ];

  return (
    <Card title="From your watch">
      {groups.map((group) => (
        <section key={group.title} className="mt-3">
          <h3 className="text-sm font-semibold text-muted">{group.title}</h3>
          <ul className="divide-y divide-line-soft">
            {group.rows.map(([label, value]) => (
              <li key={label} className="flex justify-between gap-3 py-2.5">
                <span>{label}</span>
                <b className="text-right">{value}</b>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="my-3 text-sm text-muted">
        Readings can be an hour or more behind your phone, and a day&apos;s step total usually arrives the next day. Your watch is not a medical device.
      </p>
      <Button variant="ghost" size="sm" onClick={refresh} disabled={isLoading}>
        {isLoading ? "Please wait…" : "Refresh"}
      </Button>
    </Card>
  );
}
