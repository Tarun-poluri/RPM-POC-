"use client";

import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import StatusIcon from "@/components/ui/status-icon";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { connectWatch, disconnectWatch } from "@/store/reducers/watch-reducer";
import { PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import StepActions from "./ui/step-actions";
import StepProgress from "./ui/step-progress";

const STEPS = [
  "Check your watch is paired with the Garmin Connect app on your phone.",
  "Tap Connect Garmin and sign in to your Garmin account.",
  "Approve sharing. You can stop it any time in your Garmin account.",
];

interface WatchProps {
  email: string;
  /** False when opened after sign-up, from Home, Check-in or Profile. */
  isSetup?: boolean;
}

export default function Watch({ email, isSetup = true }: WatchProps) {
  const linked = useAppSelector((state) => state.watch.linked);
  const dispatch = useAppDispatch();

  return (
    <PatientPage footnote="Sample data">
      {isSetup && <StepProgress step={4} total={4} label="Link your watch" />}
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">Link your Garmin watch</h1>
        <p className="mt-2 text-[17px] text-muted">Your nurse will do this with you.</p>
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
          defaultValue={email}
          hint="No email? A family member's email can be used, with your written consent recorded by your nurse."
        />
        <Button
          variant="ghost"
          size="lg"
          onClick={() => dispatch(linked ? disconnectWatch() : connectWatch())}
        >
          {linked ? "Disconnect Garmin" : "Connect Garmin"}
        </Button>
      </Card>
      {linked && (
        <Notice tone="success" role="status" icon={<StatusIcon status="success" size={26} />}>
          <b>Watch linked.</b> First data arrived at 10:42. Your nurse can see it now.
        </Notice>
      )}
      <Card title="What happens next">
        <ul className="mt-2.5 list-disc pl-5 leading-relaxed">
          <li>Every day at 9:00 am, you get a WhatsApp message with a link to your check-in. It takes under a minute.</li>
          <li>Wear your watch at night. Charge it while you have your morning bath.</li>
        </ul>
      </Card>
      <StepActions
        nextHref={isSetup ? PATIENT_PATH.HOME : PATIENT_PATH.CHECKIN}
        nextLabel={isSetup ? "Finish setup" : "Go to check-in"}
      />
    </PatientPage>
  );
}
