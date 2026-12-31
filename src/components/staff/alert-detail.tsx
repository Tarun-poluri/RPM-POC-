"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import KeyValueList from "@/components/ui/key-value-list";
import Notice from "@/components/ui/notice";
import { acknowledgeAlert, loadAlert } from "@/store/actions/staff-alert-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setAlert } from "@/store/reducers/staff-alert-reducer";
import type { AlertDetailProps } from "@/types/components/staff-type";
import { forError, forSuccess } from "@/utils/common-service";
import { ALERT_LEVELS, ALERT_STATUSES, NO_DATA, patientPath } from "@/utils/constant";
import { newest } from "@/utils/newest";
import AlertLayout from "./ui/alert-layout";
import HandoverForm from "./ui/handover-form";
import MeasureGrid from "./ui/measure-grid";
import ResolveForm from "./ui/resolve-form";
import Timeline from "./ui/timeline";

/** One alert, for a nurse or doctor: why it fired, who owns it, what has happened, and what to do. */
export default function AlertDetail({ initialData, basePath }: AlertDetailProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.staffAlert.alert);
  const alert = newest(stored?.id === initialData.id ? stored : null, initialData);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    dispatch(setAlert(alert));
  }, [dispatch, alert]);

  const acknowledge = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(acknowledgeAlert(alert.id));
      if (!res.success) {
        // Someone else got there first: show who.
        await dispatch(loadAlert(alert.id));
        return;
      }
      forSuccess(res.message);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const aside = (
    <>
      <Card title="Status">
        <p className="mt-2 text-[15px]">
          <b>{ALERT_STATUSES[alert.status]}</b>
          {alert.owner && ` · Owner: ${alert.isMine ? "you" : alert.owner}`}
        </p>
        {alert.acknowledgedAt && (
          <p className="text-sm text-muted">
            Acknowledged {alert.acknowledgedAt}, {alert.minutesToAcknowledge} min after it opened.
          </p>
        )}
        <Timeline events={alert.history} />
      </Card>
      {alert.status === "open" && (
        <Card className="flex flex-col gap-3">
          <p className="leading-[1.45]">
            <b>Take this alert</b> so the team knows you have it.
          </p>
          <Button size="lg" variant={alert.level === "urgent" ? "danger" : "primary"} disabled={isLoading} onClick={acknowledge}>
            {isLoading ? "Please wait…" : "Acknowledge"}
          </Button>
        </Card>
      )}
      <Card title="Contact" className="flex flex-col gap-2.5">
        {alert.patient.email ? (
          <ButtonLink href={`mailto:${alert.patient.email}`} size="lg">
            Email patient
          </ButtonLink>
        ) : (
          <p className="text-muted">No email yet. Add it on the patient page.</p>
        )}
        {alert.patient.family && (
          <a href={`mailto:${alert.patient.family.email}`} className="text-[15px] font-semibold">
            {alert.patient.family.label}
          </a>
        )}
      </Card>
      {alert.status === "acknowledged" && alert.isMine && (
        <Card title="Resolve">
          <ResolveForm alertId={alert.id} outcomes={alert.outcomes} />
        </Card>
      )}
      {alert.status === "acknowledged" && !alert.isMine && (
        <Notice tone="info">
          <b>{alert.owner} owns this alert.</b> Only the owner can resolve it.
          {alert.isOwnerInactive && " Their account is no longer active, so hand it to someone else."}
        </Notice>
      )}
      {alert.canHandOver && (
        <Card title="Hand over">
          <HandoverForm alertId={alert.id} colleagues={alert.colleagues} />
        </Card>
      )}
      {alert.resolution && (
        <Notice tone="success" role="status">
          <p>
            <b>Resolved {alert.resolution.at}.</b> {alert.resolution.outcome}.
          </p>
          {alert.resolution.note && <p className="mt-1">Note: {alert.resolution.note}</p>}
        </Notice>
      )}
    </>
  );

  return (
    <AlertLayout
      backHref={patientPath(basePath, alert.patient.id)}
      backLabel="Patient page"
      tone={alert.level}
      severity={ALERT_LEVELS[alert.level]}
      name={alert.patient.name}
      meta={alert.patient.meta}
      aside={aside}
      footnote="Alerts never close by themselves. Acknowledge here: email messages are in test mode. RPM flags readings for clinician review. It is not an emergency service."
    >
      <Card title="Why this alert">
        <p className="mt-2">
          <b>{alert.rule}</b>
        </p>
        <KeyValueList
          items={[
            { label: "Values", value: alert.values },
            { label: "Recorded", value: alert.window },
            { label: "Limits", value: alert.limits },
            { label: "Opened", value: alert.openedAt },
            ...(alert.raisedAt ? [{ label: "Raised to Urgent", value: alert.raisedAt }] : []),
          ]}
        />
      </Card>
      <Card title="Watch, last 14 days">
        <MeasureGrid measures={alert.measures} />
        <p className="mt-4 text-sm text-muted">
          The shaded band is this patient&apos;s usual range.{" "}
          <Link href={patientPath(basePath, alert.patient.id)}>Exclude a day from the baseline</Link>
        </p>
      </Card>
      <Card title="Earlier">
        {alert.earlier.length ? (
          <KeyValueList items={alert.earlier} />
        ) : (
          <p className="mt-2 text-muted">{NO_DATA}</p>
        )}
      </Card>
    </AlertLayout>
  );
}
