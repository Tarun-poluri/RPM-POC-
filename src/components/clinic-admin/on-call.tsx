"use client";

import { useState } from "react";
import HolidayForm from "@/components/clinic-admin/ui/holiday-form";
import ShiftForm from "@/components/clinic-admin/ui/shift-form";
import { TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import DataTable from "@/components/ui/data-table";
import PageHeader from "@/components/ui/page-header";
import { removeHoliday, removeShift } from "@/store/actions/on-call-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { OnCallProps } from "@/types/components/clinic-admin-type";
import type { Column } from "@/types/components/ui-type";
import type { Holiday, OnCallDay, OnCallShift } from "@/types/on-call-type";
import { cn } from "@/utils/class-names";
import { forError, forSuccess } from "@/utils/common-service";
import { ON_CALL_DAY_STARTS, ON_CALL_DAYS_SHOWN } from "@/utils/constant";
import { newest } from "@/utils/newest";

const URGENT_STEPS = [
  { time: "0 min", who: "Nurse of the patient's care team" },
  { time: "10 min", who: "Doctor of the patient's care team" },
  { time: "30 min", who: "Whoever is on call" },
];

export default function OnCall({ initialData }: OnCallProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.onCall.onCall);
  const { onCallNow, days, shifts, holidays, staff, today } = newest(stored, initialData);
  const [leaving, setLeaving] = useState<OnCallShift | null>(null);
  const [dropping, setDropping] = useState<Holiday | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const gapDays = days.filter((day) => day.gaps.length).length;

  const remove = async () => {
    if (!leaving && !dropping) {
      return;
    }
    setIsRemoving(true);
    try {
      const res = await dispatch(leaving ? removeShift(leaving.id) : removeHoliday(dropping!.day));
      if (!res.success) {
        return;
      }
      forSuccess(res.message);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsRemoving(false);
      setLeaving(null);
      setDropping(null);
    }
  };

  const dayColumns: Column<OnCallDay>[] = [
    {
      header: "Day",
      width: "32%",
      render: (day) => (
        <>
          <b>{day.label}</b> {day.isToday && <Chip tone="info">Today</Chip>}
        </>
      ),
    },
    { header: "On call", width: "36%", render: (day) => day.people.join(", ") || "Nobody" },
    {
      header: "Cover",
      width: "32%",
      render: (day) =>
        day.gaps.length ? (
          <span className="font-semibold text-urgent-dark">Nobody {day.gaps.join(", ")}</span>
        ) : (
          <Chip tone="ok">Covered</Chip>
        ),
    },
  ];

  const shiftColumns: Column<OnCallShift>[] = [
    {
      header: "Person",
      width: "28%",
      render: (shift) => (
        <>
          <b>{shift.name}</b>
          {!shift.isActive && (
            <span className="block text-[13px] font-semibold text-urgent-dark">Deactivated: not counted</span>
          )}
        </>
      ),
    },
    { header: "From", width: "30%", render: (shift) => shift.from },
    { header: "Until", width: "30%", render: (shift) => shift.to },
    {
      header: "Action",
      width: "12%",
      hideHeader: true,
      render: (shift) => (
        <TextButton aria-label={`Remove shift of ${shift.name} from ${shift.from}`} onClick={() => setLeaving(shift)}>
          Remove
        </TextButton>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="On-call and holidays" subtitle="Who gets Urgent alerts that nobody has acknowledged" />
      <section
        aria-label="On call now"
        className={cn(
          "flex flex-wrap items-center gap-x-5 gap-y-2.5 rounded-2xl px-[22px] py-[18px] text-white",
          onCallNow.length ? "bg-navy" : "bg-urgent-dark",
        )}
      >
        <span className="text-sm font-semibold text-sky">On call now</span>
        {onCallNow.map((person) => (
          <span key={`${person.name}-${person.until}`} className="flex flex-wrap items-baseline gap-x-3">
            <b className="text-xl">{person.name}</b>
            <span className="text-[15px] text-on-navy">
              {person.roleLabel}, until {person.until}
            </span>
          </span>
        ))}
        {!onCallNow.length && <b className="text-xl">Nobody. Add a shift that covers this moment.</b>}
      </section>
      <div className="flex flex-wrap items-start gap-[18px]">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-[18px]">
          <Card
            flush
            title={`Next ${ON_CALL_DAYS_SHOWN} days`}
            aside={
              <span className="text-sm text-muted">
                {gapDays ? `${gapDays} with nobody on call for some of the time` : "No gaps"} · days run{" "}
                {ON_CALL_DAY_STARTS} to {ON_CALL_DAY_STARTS}
              </span>
            }
          >
            <DataTable
              columns={dayColumns}
              rows={days}
              rowKey={(day) => day.day}
              rowClassName={(day) => (day.gaps.length ? "bg-urgent/5" : undefined)}
              minWidth={520}
            />
          </Card>
          <Card flush title="Shifts">
            <DataTable columns={shiftColumns} rows={shifts} rowKey={(shift) => shift.id} minWidth={560} />
            {!shifts.length && <p className="p-3.5 text-[15px] text-muted">No shifts on the rota.</p>}
          </Card>
        </div>
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-[18px]">
          <Card title="Add a shift">
            <ShiftForm staff={staff} />
          </Card>
          <Card title="Working hours and holidays">
            <p className="mt-1.5 text-[15px] leading-normal">
              Monday to Friday, 9:00 to 18:00. Weekends and holidays are not working hours.
            </p>
            <ul aria-label="Public holidays" className="mt-1.5 divide-y divide-line-soft">
              {holidays.map((holiday) => (
                <li key={holiday.day} className="flex items-center justify-between gap-3 py-2 text-[15px]">
                  <span>
                    <b className="block">{holiday.name}</b>
                    {holiday.label}
                  </span>
                  <TextButton aria-label={`Remove holiday ${holiday.name}`} onClick={() => setDropping(holiday)}>
                    Remove
                  </TextButton>
                </li>
              ))}
            </ul>
            {!holidays.length && <p className="py-3 text-[15px] text-muted">No holidays coming up.</p>}
            <HolidayForm today={today} />
          </Card>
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
        </div>
      </div>
      <ConfirmDialog
        open={!!leaving || !!dropping}
        title={dropping ? "Remove holiday?" : "Remove shift?"}
        message={
          dropping
            ? `${dropping.name}, ${dropping.label}, becomes a working day if it falls on a weekday.`
            : leaving?.isNow
              ? `${leaving.name} is on this shift now and stops getting on-call alerts at once.`
              : `${leaving?.name ?? ""}, ${leaving?.from ?? ""} to ${leaving?.to ?? ""}.`
        }
        confirmLabel="Yes, remove"
        isLoading={isRemoving}
        onConfirm={remove}
        onCancel={() => {
          setLeaving(null);
          setDropping(null);
        }}
      />
    </>
  );
}
