"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ErrorNotice from "@/components/ui/error-notice";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import StatusIcon from "@/components/ui/status-icon";
import { useValidator } from "@/hooks/use-validator";
import { completeSetup, setWatchLink } from "@/store/actions/patient-action";
import { forSuccess } from "@/utils/common-service";
import { PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import { LIMITS } from "@/utils/form-rules";
import type { WatchProps } from "@/types/components/patient-type";

const STEPS = [
  "Check your watch is paired with the Garmin Connect app on your phone.",
  "Tap Connect Garmin and sign in to your Garmin account.",
  "Approve sharing. You can stop it any time in your Garmin account.",
];

export default function Watch({ initialData, isSetup = true }: WatchProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.profile);
  const profile = newest(stored, initialData);
  useEffect(() => {
    dispatch(setProfile(profile));
  }, [dispatch, profile]);
  const router = useRouter();
  const { message, isValid } = useValidator();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [email, setEmail] = useState(profile.email);
  const { linked } = profile.watch;

  const toggle = async () => {
    if (!linked && !isValid()) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await dispatch(setWatchLink(!linked, email));
      if (!res.success) return setErrorMessage(res.message);
      forSuccess(res.message);
    } catch (error) {
      setErrorMessage((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const next = async () => {
    if (!isSetup) return router.push(PATIENT_PATH.CHECKIN);
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await dispatch(completeSetup());
      if (!res.success) return setErrorMessage(res.message);
      forSuccess(res.message);
      router.push(PATIENT_PATH.HOME);
    } catch (error) {
      setErrorMessage((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PatientPage>
      {isSetup && <StepProgress step={4} total={4} label="Link your watch" />}
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">Link your Garmin watch</h1>
        <p className="mt-2 text-[17px] text-muted">Your nurse can do this with you.</p>
      </div>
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
        <TextField
          label="Email for your Garmin account"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          hint={
            <>
              No email? A family member&apos;s email can be used, with your written consent recorded by
              your nurse.
              {message("Email", email, `email|max:${LIMITS.EMAIL}`)}
            </>
          }
        />
        <Button variant="ghost" size="lg" onClick={toggle} disabled={isLoading}>
          {linked ? "Disconnect Garmin" : "Connect Garmin"}
        </Button>
      </Card>
      {linked && (
        <Notice tone="success" role="status" icon={<StatusIcon status="success" size={26} />}>
          <b>Watch linked.</b>
        </Notice>
      )}
      <ErrorNotice message={errorMessage} />
      <Card title="What happens next">
        <ul className="mt-2.5 list-disc pl-5 leading-relaxed">
          <li>Check in once a day. It takes under a minute.</li>
          <li>Wear your watch at night. Charge it while you have your morning bath.</li>
        </ul>
      </Card>
      <Button size="lg" onClick={next} disabled={isLoading}>
        {isSetup ? "Finish setup" : "Go to check-in"}
      </Button>
    </PatientPage>
  );
}
