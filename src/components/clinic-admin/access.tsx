"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import DataTable from "@/components/ui/data-table";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import PageHeader from "@/components/ui/page-header";
import fieldError from "./ui/field-error";
import { getAudit } from "@/store/actions/audit-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { AuditRow } from "@/types/audit-type";
import type { AccessProps } from "@/types/components/clinic-admin-type";
import type { Column } from "@/types/components/ui-type";
import { forError } from "@/utils/common-service";
import { PATIENT_CODE_PATTERN } from "@/utils/constant";
import { newest } from "@/utils/newest";

const COLUMNS: Column<AuditRow>[] = [
  { header: "Time", width: "18%", render: (entry) => entry.time },
  { header: "Who", width: "24%", render: (entry) => entry.who },
  { header: "What", width: "44%", render: (entry) => entry.what },
  { header: "Patient", width: "14%", render: (entry) => entry.patientCode || "—" },
];

export default function Access({ initialData }: AccessProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.audit.audit);
  const { code, page, hasOlder, entries } = newest(stored, initialData);
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        patient_code: ":attribute must look like P-0042",
      },
      element: fieldError,
      validators: {
        patient_code: {
          message: "",
          rule: (value: string) => PATIENT_CODE_PATTERN.test(value.trim().toUpperCase()),
        },
      },
    }),
  );
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const load = async (nextCode: string, nextPage: number) => {
    setIsLoading(true);
    try {
      await dispatch(getAudit(nextCode, nextPage));
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      await load(search.trim().toUpperCase(), 1);
    } else {
      validator.current.showMessages();
      forceUpdate((prev) => prev + 1);
    }
  };

  const showAll = async () => {
    validator.current.hideMessages();
    validator.current.visibleFields = [];
    setSearch("");
    await load("", 1);
  };

  return (
    <>
      <PageHeader title="Access and audit" subtitle="See who viewed or changed what" />
      <div className="flex flex-wrap items-start gap-[18px]">
        <Card title="Who looked at a patient?" className="flex flex-[1_1_340px] flex-col gap-3">
          <form className="flex flex-col gap-3" onSubmit={submit} noValidate>
            <TextField
              label="Patient code"
              autoComplete="off"
              placeholder="P-0042"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              hint={validator.current.message("patient code", search, "required|patient_code")}
            />
            <div className="flex flex-wrap gap-2.5">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Please wait…" : "Search"}
              </Button>
              {code && (
                <Button type="button" variant="ghost" onClick={showAll} disabled={isLoading}>
                  Show all
                </Button>
              )}
            </div>
          </form>
          <p className="text-sm text-muted">
            Shows every staff view and action on that patient. A patient&apos;s own check-ins are not listed.
          </p>
        </Card>
        <div className="min-w-0 flex-[1_1_420px]">
          <Notice tone="info">
            Emergency access (break-glass) is not built yet; it comes before the pilot. There is nothing to
            approve, and the platform team&apos;s screens show patient codes only.
          </Notice>
        </div>
      </div>
      <Card flush title={`Audit log · ${code || "all activity"}`}>
        {entries.length ? (
          <DataTable columns={COLUMNS} rows={entries} rowKey={(entry) => entry.id} minWidth={680} />
        ) : (
          <p className="px-5 pb-5 text-muted">{code ? `No entries for ${code}.` : "No entries."}</p>
        )}
        {(page > 1 || hasOlder) && (
          <div className="flex flex-wrap items-center gap-2.5 border-t border-line-soft px-5 py-3">
            <Button variant="ghost" size="sm" disabled={isLoading || page === 1} onClick={() => load(code, page - 1)}>
              Newer
            </Button>
            <Button variant="ghost" size="sm" disabled={isLoading || !hasOlder} onClick={() => load(code, page + 1)}>
              Older
            </Button>
            <span className="text-sm text-muted">Page {page}</span>
          </div>
        )}
      </Card>
      <p className="text-[13px] text-muted">
        You see patient codes only. Readings, symptoms and notes never appear here. Times are India time.
      </p>
    </>
  );
}
