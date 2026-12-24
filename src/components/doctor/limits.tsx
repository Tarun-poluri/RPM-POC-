import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import DataTable, { type Column } from "@/components/ui/data-table";
import { InlineInput, InlineSelect, TextAreaField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import { DOCTOR_PATH } from "@/utils/constant";

type LimitRow = {
  measure: string;
  source: string;
  clinicDefault: string;
  custom?: { above: number; days: number };
};

const LIMITS: LimitRow[] = [
  { measure: "Overnight SpO2", source: "From the watch", clinicDefault: "[X]% below usual for [N] nights" },
  { measure: "SpO2 entered by patient", source: "Own oximeter", clinicDefault: "Below [X]% is Urgent" },
  { measure: "Resting heart rate", source: "From the watch", clinicDefault: "[X] above usual for [N] days", custom: { above: 15, days: 3 } },
  { measure: "Breathing rate", source: "From the watch", clinicDefault: "[X] above usual for [N] nights" },
];

const OPTIONS = ["Use clinic default", "Custom"];

const COLUMNS: Column<LimitRow>[] = [
  {
    header: "Measure",
    width: "26%",
    render: (row) => (
      <>
        <b>{row.measure}</b>
        <span className="block text-[13px] text-muted">{row.source}</span>
      </>
    ),
  },
  { header: "Clinic default (v2)", width: "30%", render: (row) => row.clinicDefault },
  {
    header: "For this patient",
    width: "44%",
    render: (row) => (
      <div className="flex flex-wrap items-center gap-2">
        <InlineSelect
          aria-label={`${row.measure} limit`}
          options={OPTIONS}
          defaultValue={row.custom ? "Custom" : OPTIONS[0]}
          className={row.custom ? "w-[150px]!" : undefined}
        />
        {row.custom && (
          <>
            <InlineInput aria-label="Beats above usual" defaultValue={row.custom.above} className="w-16! text-center" />
            <span>above usual for</span>
            <InlineInput aria-label="Days" defaultValue={row.custom.days} className="w-14! text-center" />
            <span>days</span>
          </>
        )}
      </div>
    ),
  },
];

export default function Limits() {
  return (
    <div className="mx-auto flex w-full max-w-[944px] flex-col gap-[18px]">
      <Link href={DOCTOR_PATH.ALERT} className="text-[15px] font-semibold">
        ← Meena Pillai&apos;s alert
      </Link>
      <PageHeader
        title="Limits for Meena Pillai"
        subtitle="P-0017 · Only doctors can change limits. Every change is saved with your name."
      />
      <Card flush>
        <form>
          <DataTable columns={COLUMNS} rows={LIMITS} rowKey={(row) => row.measure} minWidth={760} />
          <div className="flex flex-col gap-3 border-t border-line px-5 py-[18px]">
            <TextAreaField
              label="Reason (required)"
              required
              defaultValue="Higher resting rate expected on current medicine. Avoid repeat Review alerts."
            />
            <div className="flex flex-wrap gap-2.5">
              <ButtonLink href={DOCTOR_PATH.ALERT}>Save limits</ButtonLink>
              <ButtonLink href={DOCTOR_PATH.ALERT} variant="ghost">
                Cancel
              </ButtonLink>
            </div>
          </div>
        </form>
      </Card>
      <Card title="Starting baseline" className="flex flex-col gap-2">
        <p className="text-[15px] leading-normal">
          Her usual range is ready: 12 valid days out of the last 14. A starting baseline is only for
          new patients, until 10 valid days are collected.
        </p>
        <p className="text-sm text-muted">Kavita Desai (P-0061) is still building hers.</p>
      </Card>
      <p className="text-[13px] text-muted">[X] and [N]: values from the clinic&apos;s signed-off limits. Sample data.</p>
    </div>
  );
}
