"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import Notice from "@/components/ui/notice";
import StatusIcon from "@/components/ui/status-icon";
import { completeSetup, setWatchLink } from "@/store/actions/patient-action";
import { forError, forSuccess } from "@/utils/common-service";
import { PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import WatchConnect from "./ui/watch-connect";
import StepProgress from "./ui/step-progress";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import type { WatchProps } from "@/types/components/patient-type";

const STEPS = [
  "Pair your watch with its own app on your phone, for example NoiseFit, boAt Crest, Da Fit or Garmin Connect.",
  "Android: in that app, turn on sharing with Health Connect. Garmin watches can skip this.",
  "Tap Connect fitness watch here, then follow the connection code. You can disconnect at any time.",
];

export default function Watch({ initialData, isSetup = true }: WatchProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.profile);
  const profile = newest(stored, initialData);
  useEffect(() => {
    dispatch(setProfile(profile));
  }, [dispatch, profile]);
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const { linked, live } = profile.watch;

  const toggle = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(setWatchLink(!linked));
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

  const next = async () => {
    if (!isSetup) {
      return router.push(PATIENT_PATH.CHECKIN);
    }
    setIsLoading(true);
    try {
      const res = await dispatch(completeSetup());
      if (!res.success) {
        return;
      }
      forSuccess(res.message);
      router.push(PATIENT_PATH.HOME);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PatientPage>
      {isSetup && <StepProgress step={4} total={4} label="Link your watch" />}
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">Link your fitness watch</h1>
        <p className="mt-2 text-[17px] text-muted">Your nurse can do this with you.</p>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <ol className="flex flex-col gap-4">
            {STEPS.map((step, index) => (
              <li key={step} className="flex items-start gap-3.5 leading-normal">
                <span className="flex size-8 flex-none items-center justify-center rounded-full bg-info-soft font-bold">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <Button variant="ghost" size="lg" onClick={linked ? () => setIsAsking(true) : toggle} disabled={isLoading}>
            {isLoading ? "Please wait…" : linked ? "Disconnect watch" : "Connect fitness watch"}
          </Button>
        </Card>
        <div className="flex flex-col gap-5">
          {!live && (
            <Notice tone="info">
              <b>Test mode.</b> No watch account is connected yet. Only your choice is recorded.
            </Notice>
          )}
          {linked && (
            <Notice tone="success" role="status" icon={<StatusIcon status="success" size={26} />}>
              <b>Watch linked.</b>
            </Notice>
          )}
          {linked && live && <WatchConnect />}
          <Card title="What happens next">
            <ul className="mt-2.5 list-disc pl-5 leading-relaxed">
              <li>Check in once a day. It takes under a minute.</li>
              <li>Wear your watch at night. Charge it while you have your morning bath.</li>
            </ul>
          </Card>
        </div>
      </div>
      <Button size="lg" className="lg:w-auto! lg:min-w-[260px] lg:self-end" onClick={next} disabled={isLoading}>
        {isSetup ? "Finish setup" : "Go to check-in"}
      </Button>
      <ConfirmDialog
        open={isAsking}
        title="Disconnect fitness watch?"
        message="Your care team stops getting new watch readings until you connect again."
        confirmLabel="Yes, disconnect"
        isLoading={isLoading}
        onConfirm={toggle}
        onCancel={() => setIsAsking(false)}
      />
    </PatientPage>
  );
}
