import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import KeyValueList from "@/components/ui/key-value-list";
import PageHeader from "@/components/ui/page-header";
import type { PatientDetailProps } from "@/types/components/staff-type";
import type { Column } from "@/types/components/ui-type";
import type { StaffAlert, StaffCheckin, WatchDay } from "@/types/staff-patient-type";
import { ALERT_LEVELS, ALERT_STATUSES, alertPath, patientSetupPath } from "@/utils/constant";
import BaselineSection from "./ui/baseline-section";
import LinkStatus from "./ui/link-status";
import PatientEmailForm from "./ui/patient-email-form";

const enteredBy = (row: StaffCheckin) => (row.byFamily ? "Filled in by family member" : "Entered by patient");

const alertColumns = (basePath: string): Column<StaffAlert>[] => [
  {
    header: "Level",
    width: "12%",
    render: (row) => <Chip tone={row.level}>{ALERT_LEVELS[row.level]}</Chip>,
  },
  {
    header: "Rule and values",
    width: "52%",
    render: (row) => (
      <>
        <b className="block">{row.rule}</b>
        {row.values}
        <span className="block text-[13px] text-muted">{row.limits}</span>
      </>
    ),
  },
  { header: "Recorded", width: "18%", render: (row) => row.window },
  {
    header: "Status",
    width: "18%",
    render: (row) => (
      <>
        {ALERT_STATUSES[row.status]}
        <span className="block text-[13px] text-muted">Opened {row.openedAt}</span>
        {row.raisedAt && <span className="block text-[13px] text-muted">Raised to Urgent {row.raisedAt}</span>}
        {row.owner && <span className="block text-[13px] text-muted">Owner: {row.owner}</span>}
        {row.outcome && <span className="block text-[13px] text-muted">{row.outcome}</span>}
        <Link href={alertPath(basePath, row.id)} className="text-sm font-semibold">
          Open alert
        </Link>
      </>
    ),
  },
];

const CHECKIN_COLUMNS: Column<StaffCheckin>[] = [
  { header: "When", width: "18%", render: (row) => row.at },
  {
    header: "Answers",
    width: "62%",
    render: (row) => (
      <>
        {row.answers}
        {row.note && <span className="block text-[13px] text-muted">Note: {row.note}</span>}
      </>
    ),
  },
  { header: "Who", width: "20%", render: enteredBy },
];

const SPO2_COLUMNS: Column<StaffCheckin>[] = [
  { header: "When", width: "30%", render: (row) => row.at },
  { header: "SpO2", width: "20%", render: (row) => `${row.spo2}%` },
  { header: "Who", width: "50%", render: enteredBy },
];

const WATCH_COLUMNS: Column<WatchDay>[] = [
  { header: "Day", width: "20%", render: (row) => row.day },
  { header: "Overnight SpO2", width: "16%", render: (row) => row.spo2 },
  { header: "Resting heart rate", width: "18%", render: (row) => row.restingHr },
  { header: "Breathing rate", width: "16%", render: (row) => row.breathingRate },
  { header: "Sleep", width: "16%", render: (row) => row.sleep },
  { header: "Steps", width: "14%", render: (row) => row.steps },
];

const Empty = ({ text }: { text: string }) => <p className="px-5 pb-4 text-muted">{text}</p>;

export default function PatientDetail({ patient, basePath, limitsHref }: PatientDetailProps) {
  const spo2 = patient.checkins.filter((row) => row.spo2 !== null);
  return (
    <>
      <PageHeader
        title={patient.name}
        subtitle={patient.summary}
        action={
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href={basePath} variant="ghost">
              All patients
            </ButtonLink>
            {patient.isSettingUp && (
              <ButtonLink href={patientSetupPath(basePath, patient.id)} variant="ghost">
                Setup checklist
              </ButtonLink>
            )}
            {limitsHref && (
              <ButtonLink href={limitsHref} variant="ghost">
                Change limits
              </ButtonLink>
            )}
            {patient.email && <ButtonLink href={`mailto:${patient.email}`}>Email patient</ButtonLink>}
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-3 text-[15px]">
        <LinkStatus isLinked={patient.isLinked} />
        <span className="text-muted">Last watch data: {patient.lastWatchData ?? "none yet"}</span>
        <span className="text-muted">{patient.limits}</span>
      </div>
      <Card title="Alerts" flush>
        {patient.alerts.length ? (
          <DataTable columns={alertColumns(basePath)} rows={patient.alerts} rowKey={(row) => row.id} minWidth={720} />
        ) : (
          <Empty text="No alerts." />
        )}
      </Card>
      {patient.tasks.length > 0 && (
        <Card title="Tasks">
          <KeyValueList items={patient.tasks.map((task) => ({ label: task.label, value: `Since ${task.since}` }))} />
        </Card>
      )}
      <BaselineSection initialData={patient.baseline} />
      <Card title="Recent check-ins" flush>
        {patient.checkins.length ? (
          <DataTable columns={CHECKIN_COLUMNS} rows={patient.checkins} rowKey={(row) => row.id} minWidth={720} />
        ) : (
          <Empty text="No check-ins yet." />
        )}
      </Card>
      <Card title="SpO2 from their own oximeter" flush>
        {spo2.length ? (
          <DataTable columns={SPO2_COLUMNS} rows={spo2} rowKey={(row) => row.id} minWidth={420} />
        ) : (
          <Empty text="No readings entered." />
        )}
      </Card>
      <Card title="Watch values" flush>
        {patient.watchDays.length ? (
          <DataTable columns={WATCH_COLUMNS} rows={patient.watchDays} rowKey={(row) => row.day} minWidth={720} />
        ) : (
          <Empty text="No watch data yet." />
        )}
      </Card>
      <div className="grid items-start gap-[18px] lg:grid-cols-3">
        <Card title="Details">
          <KeyValueList items={patient.details} />
          {patient.canEditEmail && <PatientEmailForm patientId={patient.id} email={patient.email} />}
        </Card>
        <Card title="Health">
          {patient.health.length ? (
            <KeyValueList items={patient.health} />
          ) : (
            <p className="mt-2 text-muted">Not answered yet.</p>
          )}
        </Card>
        <Card title="Medicines">
          {patient.medicines.length ? (
            <KeyValueList items={patient.medicines} />
          ) : (
            <p className="mt-2 text-muted">None recorded.</p>
          )}
        </Card>
      </div>
      <p className="text-[13px] text-muted">
        RPM flags readings for clinician review. It is not an emergency service.
      </p>
    </>
  );
}
