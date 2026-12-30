"use client";

import { useEffect } from "react";
import Card from "@/components/ui/card";
import KeyValueList from "@/components/ui/key-value-list";
import TrendChart from "@/components/ui/trend-chart";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setBaseline } from "@/store/reducers/staff-patient-reducer";
import type { BaselineSectionProps } from "@/types/components/staff-type";
import { BASELINE } from "@/utils/constant";
import { newest } from "@/utils/newest";
import BaselineExclusionForm from "./baseline-exclusion-form";
import BaselineStatus from "./baseline-status";

/** Each watch measurement over its usual range, and the days left out of it. */
export default function BaselineSection({ initialData }: BaselineSectionProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.staffPatient.baseline);
  const baseline = newest(stored?.patientId === initialData.patientId ? stored : null, initialData);

  useEffect(() => {
    dispatch(setBaseline(baseline));
  }, [dispatch, baseline]);

  return (
    <Card title="Baseline" aside={<BaselineStatus validDays={baseline.validDays} isActive={baseline.isActive} />}>
      <div className="mt-3 grid gap-x-8 gap-y-6 md:grid-cols-2">
        {baseline.measures.map((measure) => (
          <div key={measure.key} role="group" aria-label={measure.label} className="flex min-w-0 flex-col gap-1.5">
            <h3 className="font-semibold">{measure.label}</h3>
            {measure.chart ? (
              <TrendChart {...measure.chart} />
            ) : (
              <p className="text-muted">No watch data in the last 14 days.</p>
            )}
            <p className="text-sm text-muted">
              {measure.usual || `No usual range yet: ${measure.validDays} of ${BASELINE.WINDOW} days with data`}
            </p>
            {measure.frozenSince && (
              <p className="text-sm text-muted">Held since {measure.frozenSince} while an alert is open.</p>
            )}
          </div>
        ))}
      </div>
      <p className="mt-4 text-[13px] text-muted">
        The shaded band is the usual range. Its rule is a placeholder, not signed off by a clinician. A baseline needs
        {BASELINE.WINDOW} days of history and {BASELINE.MIN_DAYS} usable days.
      </p>
      {baseline.excluded.length > 0 && (
        <>
          <h3 className="mt-5 font-semibold">Days left out</h3>
          <KeyValueList items={baseline.excluded} />
        </>
      )}
      <BaselineExclusionForm patientId={baseline.patientId} today={baseline.today} />
    </Card>
  );
}
