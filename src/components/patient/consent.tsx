"use client";

import { useRouter } from "next/navigation";
import { useEffect, useReducer, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Notice from "@/components/ui/notice";
import OptionCard from "@/components/ui/option-card";
import { giveConsent } from "@/store/actions/patient-action";
import { forError, forSuccess } from "@/utils/common-service";
import { PATIENT_PATH } from "@/utils/constant";
import { formatDay } from "@/utils/format";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import type { ConsentProps } from "@/types/components/patient-type";

export default function Consent({ initialData, readOnly = false }: ConsentProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.profile);
  const profile = newest(stored, initialData);
  useEffect(() => {
    dispatch(setProfile(profile));
  }, [dispatch, profile]);
  const router = useRouter();
  const [validator] = useState(
    () =>
      new SimpleReactValidator({
        element: (text: string) => (
          <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
            {text}
          </span>
        ),
      }),
  );
  // The validator changes without React knowing, so the screen is redrawn by hand. Reading
  // `version` in the messages makes the React Compiler run them again.
  const [version, forceUpdate] = useReducer((count: number) => count + 1, 0);
  const message = (label: string, value: unknown, rules: string) =>
    version >= 0
      ? validator.message(label, value, rules, {
          messages: {
            accepted: `${label} is required`,
          },
        })
      : null;
  const isValid = () => {
    if (validator.allValid()) {
      return true;
    }
    validator.showMessages();
    forceUpdate();
    return false;
  };
  const [isLoading, setIsLoading] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { consentedOn } = profile;

  const agree = async () => {
    if (!isValid()) {
      return;
    }
    setIsLoading(true);
    try {
      const res = await dispatch(giveConsent());
      if (!res.success) {
        return;
      }
      forSuccess(res.message);
      router.push(PATIENT_PATH.DETAILS);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PatientPage>
      {!readOnly && <StepProgress step={1} total={4} label="Consent" />}
      <h1 className="text-[34px] font-bold leading-[1.1]">
        {readOnly ? "What we collect and why" : "Before we start"}
      </h1>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title={readOnly ? undefined : "What we collect and why"} className="flex flex-col gap-2.5">
          <ul className="list-disc pl-5 leading-relaxed">
            <li>Your details and health history</li>
            <li>Your daily check-in answers</li>
            <li>Readings from your Garmin watch: heart rate, overnight SpO2, sleep and breathing rate</li>
          </ul>
          <p>Your care team reviews them between clinic visits.</p>
        </Card>
        <div className="flex flex-col gap-5">
          {consentedOn && <Notice tone="success">You agreed to both on {formatDay(consentedOn)}.</Notice>}
          {!readOnly && !consentedOn && (
            <>
              <div>
                <OptionCard
                  type="checkbox"
                  checked={monitoring}
                  onChange={(event) => setMonitoring(event.target.checked)}
                  label="I agree to monitoring"
                  description="Collect my check-ins and watch readings."
                />
                {message("Consent to monitoring", monitoring, "accepted")}
              </div>
              <div>
                <OptionCard
                  type="checkbox"
                  checked={sharing}
                  onChange={(event) => setSharing(event.target.checked)}
                  label="I agree to share with my care team"
                  description="My nurse and doctor can see them."
                />
                {message("Consent to sharing", sharing, "accepted")}
              </div>
            </>
          )}
          <Notice tone="warning">
            <b>No alert does not mean you are well.</b> If you feel worse, contact your care team, or call
            112/108 in an emergency.
          </Notice>
        </div>
      </div>
      {readOnly && (
        <ButtonLink href={PATIENT_PATH.PROFILE} size="lg">
          Back to profile
        </ButtonLink>
      )}
      {!readOnly &&
        (consentedOn ? (
          <ButtonLink href={PATIENT_PATH.DETAILS} size="lg">
            Continue
          </ButtonLink>
        ) : (
          <Button size="lg" className="lg:w-auto! lg:min-w-[260px] lg:self-end" onClick={agree} disabled={isLoading}>
            Agree and continue
          </Button>
        ))}
    </PatientPage>
  );
}
