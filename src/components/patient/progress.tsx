"use client";

import { useEffect } from "react";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import Notice from "@/components/ui/notice";
import TrendChart from "@/components/ui/trend-chart";
import CheckinCalendar from "./ui/checkin-calendar";
import PatientPage from "./ui/patient-page";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProgress } from "@/store/reducers/patient-reducer";
import { NO_DATA } from "@/utils/constant";
import { newest } from "@/utils/newest";
import type { ProgressProps } from "@/types/components/patient-type";

const TONES = { within: "ok", outside: "review", unknown: "gap" } as const;

export default function Progress({ initialData }: ProgressProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.progress);
  const progress = newest(stored, initialData);
  useEffect(() => {
    dispatch(setProgress(progress));
  }, [dispatch, progress]);
  const { period, days, trends, steps } = progress;
  const completed = days.filter((day) => day.status !== "missed").length;

  return (
    <PatientPage
      title="My progress"
      subtitle={`Last 14 days · ${period}`}
      footnote="Wording to be signed off by a clinician"
    >
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:order-2">
          <Card
            title="Check-ins"
            aside={completed > 0 && <b className="text-lg">{completed} of {days.length} days</b>}
            className="flex flex-col gap-3.5"
          >
            {completed ? <CheckinCalendar days={days} /> : <p className="text-muted">{NO_DATA}</p>}
          </Card>
          <Notice tone="info">
            The shaded band is your usual range, worked out from your own earlier days. Watch readings
            vary, so your care team looks at patterns over several days. This page doesn&apos;t diagnose
            anything.
          </Notice>
          <Notice tone="warning">
            Feeling worse? Don&apos;t wait for your readings to change. Email your nurse, or call 112/108 in an
            emergency.
          </Notice>
        </div>
        <Card title="Watch readings" className="flex flex-col gap-[22px] lg:col-span-2">
          <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
          {trends.map((trend) => (
            <div key={trend.label} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2.5">
                <span className="font-semibold">{trend.label}</span>
                <b className="text-[22px]">{trend.value}</b>
              </div>
              {trend.chart && (
                <>
                  <TrendChart {...trend.chart} />
                  <div className="flex items-baseline justify-between gap-2.5">
                    <span className="text-sm text-muted">{trend.usual}</span>
                    <Chip tone={TONES[trend.status]}>{trend.statusLabel}</Chip>
                  </div>
                </>
              )}
            </div>
          ))}
          <div className="flex justify-between gap-2.5 border-t border-line-soft pt-4 md:col-span-2">
            <span className="font-semibold">Steps</span>
            {steps ? (
              <span>
                <b>{steps.average.toLocaleString("en-IN")}</b> a day
                {steps.previous !== null && ` · earlier ${steps.previous.toLocaleString("en-IN")}`}
              </span>
            ) : (
              <span className="text-muted">{NO_DATA}</span>
            )}
          </div>
          </div>
        </Card>
      </div>
    </PatientPage>
  );
}
