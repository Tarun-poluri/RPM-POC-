import { TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable, { type Column } from "@/components/ui/data-table";
import { InlineSelect } from "@/components/ui/form-field";
import KeyValueList from "@/components/ui/key-value-list";
import PageHeader from "@/components/ui/page-header";
import type { Shift } from "@/utils/mock-data/admin";
import type { KeyValue } from "@/types/ui-type";

const URGENT_STEPS = [
  { time: "0 min", who: "Nurse who owns the patient" },
  { time: "10 min", who: "Patient's doctor" },
  { time: "30 min", who: "Doctor on call" },
];

interface OnCallProps {
  shifts: Shift[];
  doctors: string[];
  holidays: KeyValue[];
}

export default function OnCall({ shifts, doctors, holidays }: OnCallProps) {
  const columns: Column<Shift>[] = [
    {
      header: "Day",
      width: "40%",
      render: (shift) =>
        shift.isToday ? (
          <>
            <b>{shift.day}</b> <Chip tone="info">Today</Chip>
          </>
        ) : (
          shift.day
        ),
    },
    {
      header: "On call",
      width: "60%",
      render: (shift) => (
        <div className="max-w-[260px]">
          <InlineSelect
            aria-label={`On call ${shift.day}`}
            options={shift.warning ? [shift.doctor, ...doctors] : doctors}
            defaultValue={shift.doctor}
            invalid={Boolean(shift.warning)}
          />
          {shift.warning && (
            <span className="mt-1 block text-[13px] font-semibold text-urgent-dark">{shift.warning}</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="On-call and holidays" subtitle="Who gets Urgent alerts that nobody has acknowledged" />
      <section className="flex flex-wrap items-center gap-x-5 gap-y-2.5 rounded-2xl bg-navy px-[22px] py-[18px] text-white">
        <span className="text-sm font-semibold text-sky">On call now</span>
        <b className="text-xl">Dr Arjun Rao</b>
        <span className="text-[15px] text-on-navy">until 09:00 Friday 18 December</span>
      </section>
      <div className="flex flex-wrap items-start gap-[18px]">
        <Card
          flush
          title="This week"
          aside={<span className="text-sm text-muted">Each shift runs 09:00 to 09:00</span>}
          className="flex-[999_1_560px]"
        >
          <DataTable
            columns={columns}
            rows={shifts}
            rowKey={(shift) => shift.day}
            rowClassName={(shift) => (shift.isToday ? "bg-info-soft/50" : undefined)}
            minWidth={520}
          />
        </Card>
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-[18px]">
          <Card title="How alerts move" className="flex flex-col gap-3">
            <p className="text-sm text-muted">Urgent, any hour</p>
            {URGENT_STEPS.map((step) => (
              <p key={step.time} className="flex gap-3 text-[15px]">
                <b className="w-16 flex-none">{step.time}</b>
                {step.who}
              </p>
            ))}
            <p className="mt-1.5 text-sm text-muted">Review, working hours only</p>
            <p className="flex gap-3 text-[15px]">
              <b className="w-16 flex-none">11:00</b>Still not acknowledged: goes to the doctor
            </p>
          </Card>
          <Card title="Working hours and holidays">
            <p className="mt-1.5 text-[15px] leading-normal">
              Monday to Friday, 9:00 to 18:00. Weekends and holidays are not working hours.
            </p>
            <KeyValueList items={holidays} />
            <TextButton className="text-[15px]">+ Add a holiday</TextButton>
          </Card>
        </div>
      </div>
      <p className="text-[13px] text-muted">Sample data</p>
    </>
  );
}
