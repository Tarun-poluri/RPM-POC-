"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import DataTable from "@/components/ui/data-table";
import { InlineInput, InlineSelect, TextAreaField } from "@/components/ui/form-field";
import KeyValueList from "@/components/ui/key-value-list";
import PageHeader from "@/components/ui/page-header";
import { saveLimits } from "@/store/actions/staff-patient-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setLimits } from "@/store/reducers/staff-patient-reducer";
import type { LimitsProps } from "@/types/components/doctor-type";
import type { Column } from "@/types/components/ui-type";
import type { LimitChange, PatientLimit, PatientLimits } from "@/types/staff-patient-type";
import { forError, forSuccess, forWarning } from "@/utils/common-service";
import { DOCTOR_PATH, LIMIT_DAYS, LIMIT_REASON_MAX, NO_DATA, patientPath } from "@/utils/constant";
import { newest } from "@/utils/newest";
import { WHOLE_BETWEEN } from "@/utils/validator-rules";
import StartingBaselineForm from "./ui/starting-baseline-form";

const DEFAULT = "Use clinic default";
const CUSTOM = "Custom";

type Draft = { custom: boolean; limit: string; days: string };

const toDrafts = (data: PatientLimits): Record<string, Draft> =>
  Object.fromEntries(
    data.limits.map((row) => [
      row.rule,
      { custom: !!row.own, limit: String(row.own?.limit ?? ""), days: String(row.own?.days ?? "") },
    ]),
  );

/** The rows that differ from what is saved. */
function changesIn(limits: PatientLimit[], drafts: Record<string, Draft>): LimitChange[] {
  return limits.flatMap((row): LimitChange[] => {
    const draft = drafts[row.rule];
    if (!draft.custom) {
      return row.own ? [{ rule: row.rule, useDefault: true }] : [];
    }
    const limit = Number(draft.limit);
    const days = row.hasDays ? Number(draft.days) : undefined;
    const isSame = row.own && row.own.limit === limit && (row.own.days ?? undefined) === days;
    return isSame ? [] : [{ rule: row.rule, useDefault: false, limit, days }];
  });
}

export default function Limits({ initialData }: LimitsProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.staffPatient.limits);
  const data = newest(stored?.patientId === initialData.patientId ? stored : null, initialData);
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        max: ":attribute is too long",
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
      validators: { whole_between: WHOLE_BETWEEN },
    }),
  );
  const [drafts, setDrafts] = useState(() => toDrafts(data));
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const patientHref = patientPath(DOCTOR_PATH.PATIENTS, data.patientId);
  const set = (rule: string, change: Partial<Draft>) =>
    setDrafts({ ...drafts, [rule]: { ...drafts[rule], ...change } });

  useEffect(() => {
    dispatch(setLimits(data));
  }, [dispatch, data]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      const changes = changesIn(data.limits, drafts);
      if (!changes.length) {
        forWarning("Change a limit before saving.");
        return;
      }
      setIsLoading(true);
      try {
        const res = await dispatch(saveLimits(data.patientId, { changes, reason }));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        setDrafts(toDrafts(res.data!));
        setReason("");
        validator.current.hideMessages();
        validator.current.visibleFields = [];
      } catch (error) {
        forError((error as Error).message);
      } finally {
        setIsLoading(false);
      }
    } else {
      validator.current.showMessages();
      forceUpdate((prev) => prev + 1);
    }
  };

  /** A number box of a custom row. On the clinic default there is nothing to check, so the rule passes. */
  const numberBox = (row: PatientLimit, key: "limit" | "days", label: string, min: number, max: number) => {
    const draft = drafts[row.rule];
    const field = `${row.measure} ${key}`;
    const error = validator.current.message(
      field,
      draft.custom ? draft[key] : String(min),
      `required|whole_between:${min},${max}`,
    );
    return { field, error, input: (
      <InlineInput
        aria-label={`${row.measure} ${label}`}
        inputMode="numeric"
        value={draft[key]}
        onChange={(event) => set(row.rule, { [key]: event.target.value.replace(/\D/g, "") })}
        onBlur={() => validator.current.showMessageFor(field)}
        className="w-20! text-center"
      />
    ) };
  };

  const columns: Column<PatientLimit>[] = [
    {
      header: "Measure",
      width: "24%",
      render: (row) => (
        <>
          <b>{row.measure}</b>
          <span className="block text-[13px] text-muted">{row.source}</span>
        </>
      ),
    },
    { header: `Clinic default (v${data.version})`, width: "28%", render: (row) => row.clinicDefault },
    {
      header: "For this patient",
      width: "48%",
      render: (row) => {
        const draft = drafts[row.rule];
        const limit = numberBox(row, "limit", "limit", row.min, row.max);
        const days = row.hasDays ? numberBox(row, "days", "days", LIMIT_DAYS.MIN, LIMIT_DAYS.MAX) : null;
        return (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <InlineSelect
                aria-label={`${row.measure} setting`}
                options={[DEFAULT, CUSTOM]}
                value={draft.custom ? CUSTOM : DEFAULT}
                onChange={(event) => set(row.rule, { custom: event.target.value === CUSTOM })}
                className="w-[190px]!"
              />
              {draft.custom && (
                <>
                  {limit.input}
                  <span>{row.unit}</span>
                  {days && (
                    <>
                      <span>for</span>
                      {days.input}
                      <span>days</span>
                    </>
                  )}
                </>
              )}
            </div>
            {draft.custom && limit.error}
            {draft.custom && days?.error}
            {row.own && <span className="mt-1 block text-[13px] text-muted">Set by {row.own.setBy}</span>}
          </>
        );
      },
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-[18px]">
      <Link href={patientHref} className="text-[15px] font-semibold">
        ← Patient
      </Link>
      <PageHeader
        title={`Limits for ${data.name}`}
        subtitle={`${data.code} · Only doctors can change limits. Every change is saved with your name.`}
      />
      <Card flush>
        <form onSubmit={save} noValidate>
          <DataTable columns={columns} rows={data.limits} rowKey={(row) => row.rule} minWidth={820} />
          <div className="flex flex-col gap-3 border-t border-line px-5 py-[18px]">
            <p className="text-[13px] text-muted">
              A limit against their usual is how far from it a day must be. Red-flag check-in answers cannot be
              changed for one patient. Alerts already open keep the limits they fired on.
            </p>
            <TextAreaField
              label="Reason (required)"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              onBlur={() => validator.current.showMessageFor("reason")}
              hint={validator.current.message("reason", reason, `required|max:${LIMIT_REASON_MAX}`)}
            />
            <div className="flex flex-wrap gap-2.5">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Please wait…" : "Save limits"}
              </Button>
              <ButtonLink href={patientHref} variant="ghost">
                Cancel
              </ButtonLink>
            </div>
          </div>
        </form>
      </Card>
      <Card title="Starting baseline">
        <StartingBaselineForm patientId={data.patientId} starting={data.starting} />
      </Card>
      <Card title="Past changes">
        {data.history.length ? (
          <KeyValueList items={data.history.map((item) => ({ label: item.title, value: item.detail }))} />
        ) : (
          <p className="mt-2 text-muted">{NO_DATA}</p>
        )}
      </Card>
      <p className="text-[13px] text-muted">
        {data.isSignedOff
          ? "Clinic defaults signed off."
          : "Clinic defaults and the allowed ranges are placeholders, not signed off by a clinician."}
      </p>
    </div>
  );
}
