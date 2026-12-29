import { ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Notice from "@/components/ui/notice";
import OptionCard from "@/components/ui/option-card";
import { PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";

interface ConsentProps {
  /** False shows the notice to read again, without asking for consent. */
  isSetup?: boolean;
}

export default function Consent({ isSetup = true }: ConsentProps) {
  return (
    <PatientPage>
      {isSetup && <StepProgress step={1} total={4} label="Consent" />}
      <h1 className="text-[34px] font-bold leading-[1.1]">{isSetup ? "Before we start" : "What we collect and why"}</h1>
      <Card title={isSetup ? "What we collect and why" : undefined} className="flex flex-col gap-2.5">
        <ul className="list-disc pl-5 leading-relaxed">
          <li>Your details and health history</li>
          <li>Your daily check-in answers</li>
          <li>Readings from your Garmin watch: heart rate, overnight SpO2, sleep and breathing rate</li>
        </ul>
        <p>Your care team reviews them between clinic visits.</p>
        <TextButton className="text-[15px]">Which outside services receive data, and why</TextButton>
      </Card>
      {isSetup && (
        <>
          <OptionCard
            type="checkbox"
            defaultChecked
            label="I agree to monitoring"
            description="Collect my check-ins and watch readings."
          />
          <OptionCard
            type="checkbox"
            defaultChecked
            label="I agree to share with my care team"
            description="My nurse and doctor can see them."
          />
        </>
      )}
      <Notice tone="warning">
        <b>No alert does not mean you are well.</b> If you feel worse, contact your care team, or call
        112/108 in an emergency.
      </Notice>
      <ButtonLink href={isSetup ? PATIENT_PATH.DETAILS : PATIENT_PATH.PROFILE} size="lg">
        {isSetup ? "Agree and continue" : "Back to profile"}
      </ButtonLink>
      <p className="text-sm leading-[1.45] text-muted">
        You can withdraw consent or ask for your data to be deleted at any time, from Profile.
      </p>
    </PatientPage>
  );
}
