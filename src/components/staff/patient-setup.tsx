"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import ChoiceRow from "@/components/ui/choice-row";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import KeyValueList from "@/components/ui/key-value-list";
import Notice from "@/components/ui/notice";
import PageHeader from "@/components/ui/page-header";
import { finishOnboarding, loadOnboarding, setOnboardingItem } from "@/store/actions/staff-patient-action";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setOnboarding } from "@/store/reducers/staff-patient-reducer";
import type { PatientSetupProps } from "@/types/components/staff-type";
import { forError, forSuccess } from "@/utils/common-service";
import { CHECKLIST_REFRESH_MS, patientPath } from "@/utils/constant";
import { newest } from "@/utils/newest";

const GROUP_HEADING = "mt-3.5 text-[13px] font-bold uppercase tracking-wide text-muted";

export default function PatientSetup({ initialData, basePath }: PatientSetupProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.staffPatient.onboarding);
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const { id, onboarding: initial } = initialData;
  const onboarding = newest(stored?.patientId === id ? stored : null, initial);
  const items = [...onboarding.phone, ...onboarding.nurse];
  const done = items.filter((item) => item.done).length;
  const { isFinished } = onboarding;

  useEffect(() => {
    dispatch(setOnboarding(onboarding));
  }, [dispatch, onboarding]);

  // The patient's own steps appear by themselves.
  useEffect(() => {
    if (isFinished) {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        await dispatch(loadOnboarding(id));
      } catch (error) {
        forError((error as Error).message);
      }
    }, CHECKLIST_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [dispatch, id, isFinished]);

  const tick = async (item: string, checked: boolean) => {
    setIsLoading(true);
    try {
      await dispatch(setOnboardingItem(id, item, checked));
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const finish = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(finishOnboarding(id));
      if (!res.success) {
        return;
      }
      forSuccess(res.message);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
      setIsAsking(false);
    }
  };

  return (
    <>
      <PageHeader
        title={`Set up ${initialData.name}`}
        subtitle={`${initialData.code} · at the clinic, with the patient`}
        action={
          <ButtonLink href={patientPath(basePath, id)} variant="ghost">
            Patient page
          </ButtonLink>
        }
      />
      <div className="flex flex-wrap items-start gap-[18px]">
        <Card title="Patient details" className="flex-[1_1_340px]">
          <KeyValueList items={initialData.details} />
          {initialData.signupLinkAt && (
            <Notice tone="info" className="mt-3.5">
              <b>Test mode.</b> Sign-up link recorded {initialData.signupLinkAt}. No message was sent: ask the patient
              to open the sign-up page and use this mobile number.
            </Notice>
          )}
        </Card>
        <Card
          title="Setup checklist"
          aside={
            <b className="text-[15px]">
              {done} of {items.length} done
            </b>
          }
          className="flex-[2_1_520px]"
        >
          <progress
            value={done}
            max={items.length}
            aria-label="Setup progress"
            className="mt-2.5 block h-2 w-full overflow-hidden rounded bg-line [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-accent"
          />
          <h3 className={GROUP_HEADING}>On the patient&apos;s phone · updates by itself</h3>
          <ul className="divide-y divide-line-soft">
            {onboarding.phone.map((item) => (
              <li key={item.key} className="flex items-start gap-3 py-[11px] text-[15px] leading-snug">
                <Chip tone={item.done ? "ok" : "info"}>{item.done ? "Done" : "Waiting"}</Chip>
                <span>
                  {item.label}
                  {item.note && <span className="block text-[13px] text-muted">{item.note}</span>}
                </span>
              </li>
            ))}
          </ul>
          <h3 className={GROUP_HEADING}>You do</h3>
          <div className="divide-y divide-line-soft">
            {onboarding.nurse.map((item) => (
              <ChoiceRow
                key={item.key}
                type="checkbox"
                label={item.label}
                description={item.note}
                checked={item.done}
                disabled={isLoading || isFinished}
                onChange={(event) => tick(item.key, event.target.checked)}
                className="py-[11px]!"
              />
            ))}
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-3">
            <Button onClick={() => setIsAsking(true)} disabled={isLoading || isFinished || done < items.length}>
              Finish setup
            </Button>
            <span className="text-sm text-muted">
              {isFinished ? "Setup is finished." : "Available once every item is done."}
            </span>
          </div>
        </Card>
      </div>
      <ConfirmDialog
        open={isAsking}
        title="Finish setup?"
        message={`Monitoring starts for ${initialData.name} and the checklist can't be changed again.`}
        confirmLabel="Yes, finish"
        isLoading={isLoading}
        onConfirm={finish}
        onCancel={() => setIsAsking(false)}
      />
    </>
  );
}
