"use client";

import Link from "next/link";
import { useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import { InlineInput } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import Pagination from "@/components/ui/pagination";
import type { PatientsProps } from "@/types/components/staff-type";
import type { Column } from "@/types/components/ui-type";
import type { PatientListItem } from "@/types/staff-patient-type";
import { NO_DATA, pagePerOptions, patientPath, patientSetupPath } from "@/utils/constant";
import BaselineStatus from "./ui/baseline-status";
import LinkStatus from "./ui/link-status";

const FILTERS: { label: string; matches: (row: PatientListItem) => boolean }[] = [
  { label: "All", matches: () => true },
  { label: "Setting up", matches: (row) => row.isSettingUp },
  { label: "Not linked", matches: (row) => !row.isLinked },
  { label: "Baseline building", matches: (row) => !row.isBaselineActive },
];

/** The list arrives whole, so searching here keeps names out of web addresses. */
export default function Patients({ list, basePath, addPatientHref }: PatientsProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(pagePerOptions[1]);
  const term = search.trim().toLowerCase();
  const rows = list.patients.filter(
    (row) => filter.matches(row) && `${row.name} ${row.code}`.toLowerCase().includes(term),
  );

  // The list can shrink under the reader, so the page is kept within it.
  const shown = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)));
  const pageRows = rows.slice((shown - 1) * pageSize, shown * pageSize);

  const columns: Column<PatientListItem>[] = [
    {
      header: "Patient",
      width: "22%",
      render: (row) => (
        <>
          <Link href={patientPath(basePath, row.id)} className="font-semibold text-navy no-underline hover:underline">
            {row.name}
          </Link>
          <span className="block text-[13px] text-muted">
            {row.code}
            {row.age !== null && ` · ${row.age} y`}
          </span>
          {row.isSettingUp && <Chip tone="info">Setting up</Chip>}
        </>
      ),
    },
    {
      header: "Last check-in",
      width: "18%",
      render: (row) => (
        <>
          {row.lastCheckin ?? NO_DATA}
          {row.checkinNote && <span className="block text-[13px] text-muted">{row.checkinNote}</span>}
        </>
      ),
    },
    { header: "Last watch data", width: "15%", render: (row) => row.lastWatchData ?? NO_DATA },
    { header: "Watch link", width: "13%", render: (row) => <LinkStatus isLinked={row.isLinked} /> },
    { header: "Baseline", width: "18%", render: (row) => (
      <BaselineStatus validDays={row.validDays} windowDays={list.windowDays} isActive={row.isBaselineActive} />
    ) },
    {
      header: "Action",
      width: "14%",
      hideHeader: true,
      render: (row) => (
        <ButtonLink
          href={row.isSettingUp ? patientSetupPath(basePath, row.id) : patientPath(basePath, row.id)}
          variant="ghost"
          size="sm"
        >
          {row.isSettingUp ? "Checklist" : "Open"}
        </ButtonLink>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Patients"
        subtitle={`${list.teamName} · ${list.patients.length} patients`}
        action={<ButtonLink href={addPatientHref}>Add patient</ButtonLink>}
      />
      <div className="flex flex-wrap items-center gap-2.5">
        <InlineInput
          aria-label="Search patients"
          placeholder="Search by name or code (P-0042)"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          className="max-w-[420px] flex-[1_1_320px]"
        />
        {FILTERS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={item === filter}
            onClick={() => {
              setFilter(item);
              setPage(1);
            }}
            className="min-h-[38px] rounded-full border-[1.5px] border-field bg-white px-3.5 text-sm font-semibold aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white"
          >
            {item.label} · {list.patients.filter(item.matches).length}
          </button>
        ))}
      </div>
      <Card flush>
        <DataTable columns={columns} rows={pageRows} rowKey={(row) => row.id} minWidth={900} />
        {!rows.length && <p className="px-5 py-4 text-muted">{NO_DATA}</p>}
      </Card>
      <Pagination
        page={shown}
        pageSize={pageSize}
        total={rows.length}
        sizes={pagePerOptions}
        onPage={setPage}
        onPageSize={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />
      <p className="text-[13px] text-muted">Watch data arrives only after the patient connects a fitness watch.</p>
      <p className="text-[13px] text-muted">
        Showing {pageRows.length} of {list.patients.length} · a baseline needs {list.windowDays} days of history and {list.minDays} days of watch data out of{" "}
        {list.windowDays}
      </p>
    </>
  );
}
