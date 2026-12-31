"use client";

import { useEffect } from "react";
import Card from "@/components/ui/card";
import KeyValueList from "@/components/ui/key-value-list";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setBaseline } from "@/store/reducers/staff-patient-reducer";
import type { BaselineSectionProps } from "@/types/components/staff-type";
import { newest } from "@/utils/newest";
import BaselineExclusionForm from "./baseline-exclusion-form";
import BaselineStatus from "./baseline-status";
import MeasureGrid from "./measure-grid";

/** Each watch measurement over its usual range, and the days left out of it. */
export default function BaselineSection({ initialData }: BaselineSectionProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.staffPatient.baseline);
  const baseline = newest(stored?.patientId === initialData.patientId ? stored : null, initialData);

  useEffect(() => {
    dispatch(setBaseline(baseline));
  }, [dispatch, baseline]);

  return (
    <Card title="Baseline" aside={
        <BaselineStatus validDays={baseline.validDays} windowDays={baseline.windowDays} isActive={baseline.isActive} />
      }>
      <MeasureGrid measures={baseline.measures} />
      <p className="mt-4 text-[13px] text-muted">
        The shaded band is the usual range. Its rule is a placeholder, not signed off by a clinician. A baseline needs
        {" "}{baseline.windowDays} days of history and {baseline.minDays} usable days.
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
