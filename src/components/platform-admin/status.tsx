import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import type { Column } from "@/types/components/ui-type";
import { SelectField, TextAreaField, TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import PageHeader from "@/components/ui/page-header";
import type { FailedMessage } from "@/utils/mock-data/admin";
import ServiceCard from "./ui/service-card";
import type { StatusProps } from "@/types/components/platform-admin-type";

const COLUMNS: Column<FailedMessage>[] = [
  { header: "Time", width: "12%", render: (message) => message.time },
  { header: "Channel", width: "16%", render: (message) => message.channel },
  {
    header: "To",
    width: "26%",
    render: (message) => (
      <>
        {message.to}
        <span className="block text-[13px] text-muted">{message.about}</span>
      </>
    ),
  },
  { header: "Problem", width: "32%", render: (message) => message.problem },
  { header: "Action", width: "14%", hideHeader: true, render: () => <Button variant="ghost" size="sm">Retry</Button> },
];

export default function Status({ services, failures }: StatusProps) {
  const issues = services.filter((service) => service.needsLook).length;

  return (
    <>
      <PageHeader
        title="System status"
        subtitle="All data stays in India (Mumbai) · patient codes only"
        action={<Chip tone="review" className="text-sm!">{issues} thing needs a look</Chip>}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => (
          <ServiceCard key={service.name} {...service} />
        ))}
      </div>
      <div className="flex flex-wrap items-start gap-[18px]">
        <Card flush title="Failed messages" className="flex-[999_1_560px]">
          <DataTable columns={COLUMNS} rows={failures} rowKey={(message) => message.time} minWidth={600} />
        </Card>
        <Card title="Emergency access" className="flex-[1_1_340px]">
          <form className="mt-3 flex flex-col gap-3">
            <p className="text-sm leading-[1.45] text-muted">
              To see one patient&apos;s data, ask the clinic admin. Up to 4 hours, and every view is logged.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Patient code" defaultValue="P-0051" />
              <SelectField label="How long" options={["2 hours", "1 hour", "4 hours"]} />
            </div>
            <TextAreaField
              label="Reason"
              defaultValue="No watch data for 26 hours. Need to check the raw records from ROOK."
            />
            <Notice tone="warning" role="status">
              Sent at 10:20 · waiting for Sunita Kulkarni (clinic admin)
            </Notice>
          </form>
        </Card>
      </div>
      <p className="text-[13px] text-muted">Sample data</p>
    </>
  );
}
