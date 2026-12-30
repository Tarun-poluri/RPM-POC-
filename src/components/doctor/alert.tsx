"use client";

import { useState } from "react";
import AlertLayout from "@/components/staff/ui/alert-layout";
import ResolveFields from "@/components/staff/ui/resolve-fields";
import Timeline from "@/components/staff/ui/timeline";
import type { TimelineEvent } from "@/types/components/staff-type";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import KeyValueList from "@/components/ui/key-value-list";
import Notice from "@/components/ui/notice";
import TrendChart from "@/components/ui/trend-chart";
import { DOCTOR_PATH } from "@/utils/constant";
import type { DoctorAlertProps } from "@/types/components/doctor-type";

const RECENT_READINGS = [
  { date: "15 Dec", value: "92" },
  { date: "16 Dec", value: "94" },
  { date: "17 Dec", value: "95" },
];

export default function DoctorAlert({ outcomes }: DoctorAlertProps) {
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const [isResolved, setIsResolved] = useState(false);

  const events: TimelineEvent[] = [
    { time: "09:00", tone: "review", text: "Opened. Nurse Priya Nair told in the app and on WhatsApp." },
    { time: "11:00", tone: "urgent", text: "Not acknowledged, so it came to you." },
  ];
  if (isAcknowledged) {
    events.push({ time: "11:06", tone: "ok", text: "Acknowledged by you." });
  }

  const aside = (
    <>
      <Card title="Status">
        <Timeline events={events} />
      </Card>
      {!isAcknowledged && (
        <Card className="flex flex-col gap-3">
          <p className="leading-[1.45]">
            <b>Take this alert</b> so the nurse knows you have it.
          </p>
          <Button size="lg" onClick={() => setIsAcknowledged(true)}>
            Acknowledge
          </Button>
        </Card>
      )}
      {isAcknowledged && !isResolved && (
        <>
          <Card title="Resolve" className="flex flex-col gap-1.5">
            <p className="text-sm text-muted">Call her or ask the nurse to, then pick what happened.</p>
            <ButtonLink href="tel:+910000000000" variant="ghost">
              Call patient
            </ButtonLink>
            <ResolveFields
              outcomes={outcomes}
              selected="Advised rescue medicine or self-management plan"
              note="Feels well. Known higher resting rate on new medicine. Review at next visit."
            />
            <Button size="lg" className="mt-2" onClick={() => setIsResolved(true)}>
              Resolve alert
            </Button>
          </Card>
          <ButtonLink href={DOCTOR_PATH.LIMITS} variant="ghost">
            Change limits for this patient
          </ButtonLink>
        </>
      )}
      {isResolved && (
        <Notice tone="success" role="status">
          <p className="mb-2.5">
            <b>Alert resolved.</b> The nurse can see your note.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href={DOCTOR_PATH.HOME} variant="ghost">
              Back to Today
            </ButtonLink>
            <ButtonLink href={DOCTOR_PATH.LIMITS} variant="ghost">
              Change her limits
            </ButtonLink>
          </div>
        </Notice>
      )}
    </>
  );

  return (
    <AlertLayout
      backHref={DOCTOR_PATH.HOME}
      tone="review"
      severity="Review"
      name="Meena Pillai"
      meta="P-0017 · 64 y · COPD · Pulmonary A"
      aside={aside}
      footnote="Sample data"
    >
      <Card title="Why this alert" className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          Resting heart rate above her usual range, 3 days running · clinic default limits v2
        </p>
        <TrendChart
          height={80}
          displayHeight={120}
          band={{ y: 40, height: 20 }}
          points="0,50 23,52 46,48 69,50 92,54 115,48 138,50 162,52 185,48 208,50 231,46 254,24 277,20 300,18"
          description="Resting heart rate over 14 days, above the usual band for the last 3 days"
        />
        <div className="flex justify-between text-[13px] text-muted">
          <span>4 Dec</span>
          <span>Shaded: usual 78–84 (14-day median)</span>
          <span>17 Dec</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {RECENT_READINGS.map((reading) => (
            <div key={reading.date} className="rounded-xl bg-review-soft px-3.5 py-3">
              <span className="text-[13px] text-muted">{reading.date}</span>
              <b className="block text-[22px]">{reading.value}</b>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Context">
        <KeyValueList
          items={[
            { label: "Today's check-in, 08:55", value: "Breathing same as usual · no fever" },
            { label: "Overnight SpO2", value: "93% · within usual range" },
            { label: "Medicines", value: "Tiotropium daily · salbutamol when needed" },
            { label: "Last 90 days", value: "No other alerts" },
          ]}
        />
      </Card>
    </AlertLayout>
  );
}
