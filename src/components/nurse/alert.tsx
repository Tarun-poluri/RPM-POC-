"use client";

import { useState } from "react";
import AlertLayout from "@/components/staff/ui/alert-layout";
import ResolveFields from "@/components/staff/ui/resolve-fields";
import Timeline, { type TimelineEvent } from "@/components/staff/ui/timeline";
import { Button, ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import KeyValueList from "@/components/ui/key-value-list";
import Notice from "@/components/ui/notice";
import TrendChart from "@/components/ui/trend-chart";
import { NURSE_PATH } from "@/utils/constant";
import type { URGENT_ALERT } from "@/utils/mock-data/staff";
import type { Trend } from "@/types/ui-type";

interface NurseAlertProps {
  alert: typeof URGENT_ALERT;
  trends: Trend[];
  outcomes: string[];
}

export default function NurseAlert({ alert, trends, outcomes }: NurseAlertProps) {
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const [isResolved, setIsResolved] = useState(false);

  const events: TimelineEvent[] = [
    { time: "09:12", tone: "urgent", text: "Opened. Paged you on WhatsApp, SMS, email and in the app." },
    isAcknowledged
      ? { time: "09:15", tone: "ok", text: "Acknowledged by you. The doctor step at 09:22 is cancelled." }
      : { time: "09:22", tone: "review", text: "Goes to Dr Arjun Rao if nobody acknowledges." },
  ];

  const aside = (
    <>
      <Card title="Status">
        <Timeline events={events} />
      </Card>
      {!isAcknowledged && (
        <Card className="flex flex-col gap-3 border-urgent!">
          <p className="leading-[1.45]">
            <b>Take this alert</b> so the team knows you&apos;re on it.
          </p>
          <Button variant="danger" size="lg" onClick={() => setIsAcknowledged(true)}>
            Acknowledge
          </Button>
          <p className="text-[13px] text-muted">Or tap Acknowledge in the WhatsApp message.</p>
        </Card>
      )}
      {isAcknowledged && !isResolved && (
        <>
          <Card title="1. Call" className="flex flex-col gap-2.5">
            <ButtonLink href={`tel:${alert.phone.replaceAll(" ", "")}`} size="lg">
              Call patient · {alert.phone}
            </ButtonLink>
            <a href={`tel:${alert.family.phone}`} className="text-[15px] font-semibold">
              {alert.family.label}
            </a>
          </Card>
          <Card title="2. Resolve" className="flex flex-col gap-1.5">
            <p className="text-sm text-muted">
              Pick what happened. If it&apos;s still open at 10:15, we remind you.
            </p>
            <ResolveFields
              outcomes={outcomes}
              selected="Sent to emergency care"
              note="Spoke to daughter. Advised 108; ambulance on the way."
            />
            <Button size="lg" className="mt-2" onClick={() => setIsResolved(true)}>
              Resolve alert
            </Button>
            <TextButton className="mt-1.5 self-center text-[15px]">Hand over to someone else</TextButton>
          </Card>
        </>
      )}
      {isResolved && (
        <Notice tone="success" role="status">
          <p className="mb-2.5">
            <b>Alert resolved.</b> Outcome and note are saved to the patient&apos;s record.
          </p>
          <ButtonLink href={NURSE_PATH.HOME} variant="ghost">
            Back to Today
          </ButtonLink>
        </Notice>
      )}
    </>
  );

  return (
    <AlertLayout
      backHref={NURSE_PATH.HOME}
      tone="urgent"
      severity="Urgent"
      name={alert.name}
      meta={alert.meta}
      aside={aside}
      footnote="Alerts never close by themselves. Sample data."
    >
      <Card title="Why this alert">
        <p className="mt-1 text-sm text-muted">Check-in at 09:12 had a red-flag answer · clinic default limits v2</p>
        <KeyValueList
          items={[
            { label: "Breathing compared with usual", value: <Chip tone="urgent">Much worse</Chip> },
            { label: "Phlegm changed colour or amount", value: <b>Yes</b> },
            { label: "Rescue inhaler more than usual", value: <b>Yes</b> },
            { label: "Fever", value: <b>No</b> },
            { label: "Filled in by", value: <b>Family member</b> },
          ]}
        />
      </Card>
      <Card
        title="Watch, last 14 days"
        aside={<span className="text-sm text-muted">Last data 06:40 · not the trigger</span>}
        className="flex flex-col gap-4"
      >
        <div className="grid gap-[18px] sm:grid-cols-3">
          {trends.map((trend) => (
            <div key={trend.label} className="flex flex-col gap-1">
              <div className="flex justify-between gap-2 text-sm">
                <span>{trend.label}</span>
                <b>{trend.value}</b>
              </div>
              <TrendChart {...trend} width={200} displayHeight={60} />
              <span className="text-[13px] text-muted">{trend.usual}</span>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted">
          Shaded band: this patient&apos;s usual range (14-day median).{" "}
          <TextButton>Exclude a day from the baseline</TextButton>
        </p>
      </Card>
      <Card title="Earlier">
        <KeyValueList
          items={[
            { label: "16 Dec check-in", value: "Breathing worse · phlegm no" },
            { label: "15 Dec check-in", value: "Breathing same as usual" },
            { label: "2 Nov · Review alert", value: "Resolved: called patient, no action needed" },
          ]}
        />
      </Card>
    </AlertLayout>
  );
}
