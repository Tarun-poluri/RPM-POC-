"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import StatusIcon from "@/components/ui/status-icon";
import { completeSetup, setWatchLink } from "@/store/actions/patient-action";
import { forError, forSuccess } from "@/utils/common-service";
import { PATIENT_PATH, LIMITS } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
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
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        email: ":attribute must be a valid email address",
        max: ":attribute is too long",
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
    }),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [email, setEmail] = useState(profile.email);
  const { linked } = profile.watch;

  const toggle = async () => {
    if (linked || validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(setWatchLink(!linked, email));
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
    } else {
      validator.current.showMessages();
      forceUpdate((prev) => prev + 1);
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
        <h1 className="text-[34px] font-bold leading-[1.1]">Link your Garmin watch</h1>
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
          <TextField
            label="Email for your Garmin account"
            onBlur={() => validator.current.showMessageFor("email")}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            hint={
              <>
                No email? A family member&apos;s email can be used, with your written consent recorded by
                your nurse.
                {validator.current.message("email", email, `email|max:${LIMITS.EMAIL}`)}
              </>
            }
          />
          <Button variant="ghost" size="lg" onClick={linked ? () => setIsAsking(true) : toggle} disabled={isLoading}>
            {isLoading ? "Please wait…" : linked ? "Disconnect Garmin" : "Connect Garmin"}
          </Button>
        </Card>
        <div className="flex flex-col gap-5">
          <Notice tone="info">
            <b>Test mode.</b> No Garmin account is connected yet. Only your choice is recorded.
          </Notice>
          {linked && (
            <Notice tone="success" role="status" icon={<StatusIcon status="success" size={26} />}>
              <b>Watch linked.</b>
            </Notice>
          )}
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
        title="Disconnect Garmin?"
        message="Your care team stops getting new watch readings until you connect again."
        confirmLabel="Yes, disconnect"
        isLoading={isLoading}
        onConfirm={toggle}
        onCancel={() => setIsAsking(false)}
      />
    </PatientPage>
  );
}
