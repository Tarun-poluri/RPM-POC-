"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ErrorNotice from "@/components/ui/error-notice";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Notice from "@/components/ui/notice";
import OptionCard from "@/components/ui/option-card";
import { useValidator } from "@/hooks/use-validator";
import { giveConsent } from "@/store/actions/patient-action";
import { forSuccess } from "@/utils/common-service";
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
  const { message, isValid } = useValidator();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [monitoring, setMonitoring] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { consentedOn } = profile;

  const agree = async () => {
    if (!isValid()) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await dispatch(giveConsent());
      if (!res.success) return setErrorMessage(res.message);
      forSuccess(res.message);
      router.push(PATIENT_PATH.DETAILS);
    } catch (error) {
      setErrorMessage((error as Error).message);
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
      <Card title={readOnly ? undefined : "What we collect and why"} className="flex flex-col gap-2.5">
        <ul className="list-disc pl-5 leading-relaxed">
          <li>Your details and health history</li>
          <li>Your daily check-in answers</li>
          <li>Readings from your Garmin watch: heart rate, overnight SpO2, sleep and breathing rate</li>
        </ul>
        <p>Your care team reviews them between clinic visits.</p>
      </Card>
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
            {message("monitoring consent", monitoring, "accepted", "Tick this to continue.")}
          </div>
          <div>
            <OptionCard
              type="checkbox"
              checked={sharing}
              onChange={(event) => setSharing(event.target.checked)}
              label="I agree to share with my care team"
              description="My nurse and doctor can see them."
            />
            {message("sharing consent", sharing, "accepted", "Tick this to continue.")}
          </div>
        </>
      )}
      <ErrorNotice message={errorMessage} />
      <Notice tone="warning">
        <b>No alert does not mean you are well.</b> If you feel worse, contact your care team, or call
        112/108 in an emergency.
      </Notice>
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
          <Button size="lg" onClick={agree} disabled={isLoading}>
            Agree and continue
          </Button>
        ))}
    </PatientPage>
  );
}
