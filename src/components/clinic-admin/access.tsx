import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import type { Column } from "@/types/components/ui-type";
import { InlineInput } from "@/components/ui/form-field";
import KeyValueList from "@/components/ui/key-value-list";
import PageHeader from "@/components/ui/page-header";
import type { AuditEntry } from "@/utils/mock-data/admin";
import type { AccessProps } from "@/types/components/clinic-admin-type";

const COLUMNS: Column<AuditEntry>[] = [
  { header: "Time", width: "12%", render: (entry) => entry.time },
  { header: "Who", width: "26%", render: (entry) => entry.who },
  { header: "What", width: "44%", render: (entry) => entry.what },
  { header: "Patient", width: "18%", render: (entry) => entry.patient },
];

export default function Access({ entries }: AccessProps) {
  return (
    <>
      <PageHeader title="Access and audit" subtitle="Approve emergency access for the platform team, and see who did what" />
      <div className="flex flex-wrap items-start gap-[18px]">
        <Card
          title="Access request"
          aside={<Chip tone="review">Waiting for you</Chip>}
          className="flex flex-[1_1_420px] flex-col gap-3 border-2! border-review-line!"
        >
          <KeyValueList
            items={[
              { label: "From", value: <b>Rahul S · Platform admin</b> },
              { label: "Patient", value: <b>P-0051</b> },
              { label: "How long", value: <b>2 hours (most allowed: 4)</b> },
              { label: "Reason", value: "No watch data for 26 hours. Need to check the raw records from ROOK." },
              { label: "Asked at", value: "10:20 today" },
            ]}
          />
          <div className="flex flex-wrap gap-2.5">
            <Button>Approve for 2 hours</Button>
            <Button variant="ghost">Decline</Button>
          </div>
          <p className="text-sm text-muted">Access ends by itself. Everything they open is logged below.</p>
        </Card>
        <Card title="Who looked at a patient?" className="flex flex-[1_1_340px] flex-col gap-2.5">
          <div className="flex gap-2">
            <InlineInput aria-label="Patient code" defaultValue="P-0042" />
            <Button>Search</Button>
          </div>
          <p className="text-sm text-muted">Shows every view and action on that patient.</p>
        </Card>
      </div>
      <Card flush title="Audit log · today" aside={<Button variant="ghost" size="sm">Download CSV</Button>}>
        <DataTable
          columns={COLUMNS}
          rows={entries}
          rowKey={(entry) => `${entry.time}-${entry.patient}`}
          minWidth={680}
        />
      </Card>
      <p className="text-[13px] text-muted">
        You see patient codes only. Readings, symptoms and notes never appear here. Sample data.
      </p>
    </>
  );
}
