import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import Notice from "@/components/ui/notice";
import TrendChart from "@/components/ui/trend-chart";
import type { DayStatus, PatientTrend } from "@/utils/mock-data/patient";
import CheckinCalendar from "./ui/checkin-calendar";
import PatientPage from "./ui/patient-page";

interface ProgressProps {
  days: { day: number; status: DayStatus }[];
  trends: PatientTrend[];
}

export default function Progress({ days, trends }: ProgressProps) {
  const completed = days.filter((day) => day.status !== "missed").length;

  return (
    <PatientPage
      className="max-w-[640px]!"
      title="My progress"
      subtitle="Last 14 days · 4 to 17 December"
      footnote="Sample data · wording to be signed off by a clinician"
    >
      <Card
        title="Check-ins"
        aside={<b className="text-lg">{completed} of {days.length} days</b>}
        className="flex flex-col gap-3.5"
      >
        <CheckinCalendar days={days} />
      </Card>
      <Card title="Watch readings" className="flex flex-col gap-[22px]">
        {trends.map((trend) => (
          <div key={trend.label} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2.5">
              <span className="font-semibold">{trend.label}</span>
              <b className="text-[22px]">{trend.value}</b>
            </div>
            <TrendChart {...trend} />
            <div className="flex items-baseline justify-between gap-2.5">
              <span className="text-sm text-muted">{trend.usual}</span>
              <Chip tone={trend.inRange ? "ok" : "review"}>
                {trend.inRange ? "Within your usual range" : "Shorter than usual"}
              </Chip>
            </div>
          </div>
        ))}
        <div className="flex justify-between gap-2.5 border-t border-line-soft pt-4">
          <span className="font-semibold">Steps</span>
          <span>
            <b>3,420</b> a day · up from 3,100
          </span>
        </div>
      </Card>
      <Notice tone="info">
        The shaded band is your usual range, worked out from your own last 14 days. Watch readings
        vary, so your care team looks at patterns over several days. This page doesn&apos;t diagnose
        anything.
      </Notice>
      <Notice tone="warning">
        Feeling worse? Don&apos;t wait for your readings to change. Call your nurse, or 112/108 in an
        emergency.
      </Notice>
    </PatientPage>
  );
}
