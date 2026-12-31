"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import PageHeader from "@/components/ui/page-header";
import StatTile from "@/components/ui/stat-tile";
import { loadToday } from "@/store/actions/today-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { cn } from "@/utils/class-names";
import { forError } from "@/utils/common-service";
import { ALERT_LEVELS, NOTIFICATION_REFRESH_MS, alertPath, patientPath } from "@/utils/constant";
import { newest } from "@/utils/newest";
import type { TodayProps } from "@/types/components/staff-type";
import type { TodayAlert, TodayTask, UnlinkedPatient } from "@/types/today-type";
import QueueRow from "./ui/queue-row";
import TodayMetrics from "./ui/today-metrics";

const SECTIONS = [
  { level: "urgent", title: "Contact the patient now" },
  { level: "review", title: "Look at today, in working hours" },
] as const;

/** An alert raised to Urgent counts as new again. */
const seenKey = (alert: TodayAlert) => `${alert.id}:${alert.level}`;

function statusText(alert: TodayAlert) {
  if (alert.status === "open") {
    return "Not acknowledged";
  }
  return `Acknowledged by ${alert.isMine ? "you" : alert.owner}`;
}

const alertItem = (alert: TodayAlert, basePath: string) => ({
  name: alert.name,
  meta: alert.meta,
  reason: alert.rule,
  detail: alert.values,
  status: [
    statusText(alert),
    `opened ${alert.openedAt}`,
    alert.raisedAt ? `raised to Urgent ${alert.raisedAt}` : "",
  ]
    .filter(Boolean)
    .join(" · "),
  action: {
    label: "Open alert",
    href: alertPath(basePath, alert.id),
    variant: alert.level === "urgent" && alert.status === "open" ? ("danger" as const) : ("ghost" as const),
  },
});

const EmailLink = ({ email }: { email: string }) =>
  email ? <a href={`mailto:${email}`}>Email patient</a> : <span>No email yet</span>;

const taskItem = (task: TodayTask, basePath: string) => ({
  name: task.name,
  meta: task.meta,
  reason: task.label,
  detail: `Since ${task.since}`,
  status: <EmailLink email={task.email} />,
  action: { label: "Open patient", href: patientPath(basePath, task.patientId), variant: "ghost" as const },
});

const unlinkedItem = (patient: UnlinkedPatient, basePath: string) => ({
  name: patient.name,
  meta: patient.meta,
  reason: "Watch not linked",
  detail: patient.lastWatchData ? `Last watch data ${patient.lastWatchData}` : "No watch data yet",
  status: <EmailLink email={patient.email} />,
  action: { label: "View patient", href: patientPath(basePath, patient.patientId), variant: "ghost" as const },
});

/** The nurse's and doctor's home screen: open alerts by level, tasks and response figures. */
export default function Today({ initialData, basePath }: TodayProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.today.today);
  const data = newest(stored, initialData);
  const [seen, setSeen] = useState(() => new Set(data.alerts.map(seenKey)));
  const [isLoading, setIsLoading] = useState(false);
  // New alerts are sorted as the list is, so the first is the most pressing.
  const fresh = data.alerts.filter((alert) => alert.status === "open" && !seen.has(seenKey(alert)));
  const banner = fresh[0];

  // New alerts appear without a reload. Reading them is not counted as activity (BR-78).
  useEffect(() => {
    const refresh = async () => {
      setIsLoading(true);
      try {
        const res = await dispatch(loadToday());
        if (!res.success) {
          forError(res.message);
        }
      } catch (error) {
        forError((error as Error).message);
      } finally {
        setIsLoading(false);
      }
    };
    const timer = window.setInterval(refresh, NOTIFICATION_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [dispatch]);

  const count = (level: TodayAlert["level"]) => data.alerts.filter((alert) => alert.level === level).length;

  return (
    <>
      {banner && (
        <div
          role="alert"
          className={cn(
            "flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-[14px] px-[18px] py-3.5",
            banner.level === "urgent" ? "bg-urgent text-white" : "border border-line bg-white",
          )}
        >
          <b>New {ALERT_LEVELS[banner.level]} alert</b>
          <span className="flex-[1_1_320px] text-[15px]">
            {banner.meta} {banner.name} · {banner.rule}
            {fresh.length > 1 && ` · and ${fresh.length - 1} more new`}
          </span>
          <ButtonLink
            href={alertPath(basePath, banner.id)}
            variant={banner.level === "urgent" ? "inverse" : "primary"}
            size="sm"
          >
            Open
          </ButtonLink>
          <Button
            variant={banner.level === "urgent" ? "inverse" : "ghost"}
            size="sm"
            onClick={() => setSeen(new Set(data.alerts.map(seenKey)))}
          >
            Dismiss
          </Button>
        </div>
      )}
      <PageHeader
        title="Today"
        subtitle={`${data.date} · ${data.teamName} · working hours 9:00–18:00, Monday to Friday`}
        action={<p className="text-sm text-muted">{isLoading ? "Updating…" : `Updated ${data.updatedAt}`}</p>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label={<Chip tone="urgent">Urgent open</Chip>} value={count("urgent")} />
        <StatTile label={<Chip tone="review">Review open</Chip>} value={count("review")} />
        <StatTile label={<Chip tone="gap">Tasks</Chip>} value={data.tasks.length} />
        <StatTile label="Resolved today" value={data.resolvedToday} />
        <StatTile label="Patients monitored" value={data.monitored} />
      </div>
      <Card flush>
        {SECTIONS.map(({ level, title }) => (
          <section key={level} aria-label={`${ALERT_LEVELS[level]} alerts`}>
            <h2 className="flex items-center gap-2.5 border-t border-line bg-surface px-5 py-3.5 text-[15px] font-bold first:border-t-0">
              <Chip tone={level}>{ALERT_LEVELS[level]}</Chip>
              {title}
            </h2>
            {data.alerts
              .filter((alert) => alert.level === level)
              .map((alert) => (
                <QueueRow key={alert.id} item={alertItem(alert, basePath)} />
              ))}
            {!count(level) && (
              <p className="border-t border-line-soft px-5 py-4 text-muted">No open {ALERT_LEVELS[level]} alerts.</p>
            )}
          </section>
        ))}
        <section aria-label="Tasks">
          <h2 className="flex items-center gap-2.5 border-t border-line bg-surface px-5 py-3.5 text-[15px] font-bold">
            <Chip tone="gap">Tasks</Chip>
            Data gaps and missed check-ins
          </h2>
          {data.tasks.map((task) => (
            <QueueRow key={task.id} item={taskItem(task, basePath)} />
          ))}
          {!data.tasks.length && <p className="border-t border-line-soft px-5 py-4 text-muted">No open tasks.</p>}
        </section>
        <section aria-label="Watch not linked">
          <h2 className="flex items-center gap-2.5 border-t border-line bg-surface px-5 py-3.5 text-[15px] font-bold">
            <Chip tone="gap">Not linked</Chip>
            No watch data can arrive for these patients
          </h2>
          {data.unlinked.map((patient) => (
            <QueueRow key={patient.patientId} item={unlinkedItem(patient, basePath)} />
          ))}
          {!data.unlinked.length && (
            <p className="border-t border-line-soft px-5 py-4 text-muted">Every monitored patient is linked.</p>
          )}
        </section>
      </Card>
      <TodayMetrics metrics={data.metrics} />
      <p className="text-[13px] text-muted">
        RPM flags readings for clinician review. It is not an emergency service.
      </p>
    </>
  );
}
