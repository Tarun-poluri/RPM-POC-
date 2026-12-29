import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import type { Column } from "@/types/components/ui-type";
import { InlineInput } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import type { PatientRow } from "@/utils/mock-data/staff";
import type { PatientsProps } from "@/types/components/staff-type";

const FILTERS = ["All · 24", "Open alerts · 3", "Tasks · 3", "Setting up · 2"];

export default function Patients({ rows, alertHref, addPatientHref }: PatientsProps) {
  const hrefFor = (row: PatientRow) => (row.isSettingUp ? addPatientHref : alertHref);

  const columns: Column<PatientRow>[] = [
    {
      header: "Patient",
      width: "22%",
      render: (row) => (
        <>
          <Link href={hrefFor(row)} className="font-semibold text-navy no-underline hover:underline">
            {row.name}
          </Link>
          <span className="block text-[13px] text-muted">
            {row.code} · {row.age} y
          </span>
        </>
      ),
    },
    {
      header: "Last check-in",
      width: "18%",
      render: (row) => (
        <>
          {row.lastCheckin}
          {row.checkinNote && <span className="block text-[13px] text-muted">{row.checkinNote}</span>}
        </>
      ),
    },
    { header: "Last watch data", width: "15%", render: (row) => row.lastData },
    { header: "Usual range", width: "17%", render: (row) => row.range },
    {
      header: "Open",
      width: "14%",
      render: (row) =>
        row.open ? <Chip tone={row.open.tone}>{row.open.label}</Chip> : <span className="text-muted">None</span>,
    },
    {
      header: "Action",
      width: "14%",
      hideHeader: true,
      render: (row) => (
        <ButtonLink href={hrefFor(row)} variant={row.open?.tone === "urgent" ? "primary" : "ghost"} size="sm">
          {row.isSettingUp ? "Checklist" : "Open"}
        </ButtonLink>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Patients"
        subtitle="Pulmonary A · 24 monitored"
        action={<ButtonLink href={addPatientHref}>Add patient</ButtonLink>}
      />
      <div className="flex flex-wrap items-center gap-2.5">
        <InlineInput
          aria-label="Search patients"
          placeholder="Search by name or code (P-0042)"
          className="max-w-[420px] flex-[1_1_320px]"
        />
        {FILTERS.map((filter, index) => (
          <button
            key={filter}
            type="button"
            aria-pressed={index === 0}
            className="min-h-[38px] rounded-full border-[1.5px] border-field bg-white px-3.5 text-sm font-semibold aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white"
          >
            {filter}
          </button>
        ))}
      </div>
      <Card flush>
        <DataTable columns={columns} rows={rows} rowKey={(row) => row.code} minWidth={900} />
      </Card>
      <p className="text-[13px] text-muted">
        Showing {rows.length} of 24 · usual range needs 10 valid days out of 14 · sample data
      </p>
    </>
  );
}
