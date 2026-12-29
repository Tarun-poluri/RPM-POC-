"use client";

import { useEffect } from "react";
import Card from "@/components/ui/card";
import KeyValueList from "@/components/ui/key-value-list";
import Notice from "@/components/ui/notice";
import StatusIcon from "@/components/ui/status-icon";
import { PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import StepActions from "./ui/step-actions";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setLatestCheckin } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import type { SavedProps } from "@/types/components/patient-type";

export default function Saved({ initialData }: SavedProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.latestCheckin);
  const checkin = newest(stored, initialData);
  useEffect(() => {
    dispatch(setLatestCheckin(checkin));
  }, [dispatch, checkin]);
  const { answers } = checkin;
  const hasCheckin = answers.length > 0;

  return (
    <PatientPage className="gap-[22px]! pt-12!">
      {hasCheckin && <StatusIcon status="success" label="Saved" size={64} />}
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">
          {hasCheckin ? "Thank you. Your check-in is saved." : "No check-in yet"}
        </h1>
        {hasCheckin && <p className="mt-2 text-lg text-muted">Your care team can see it.</p>}
      </div>
      {hasCheckin && (
        <Card>
          <KeyValueList items={answers} />
        </Card>
      )}
      <Notice tone="info">Please check in again tomorrow.</Notice>
      <StepActions
        nextHref={PATIENT_PATH.HOME}
        nextLabel="Back to home"
        backHref={PATIENT_PATH.PROGRESS}
        backLabel="See my progress"
      />
    </PatientPage>
  );
}
