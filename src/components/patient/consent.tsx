import { ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Notice from "@/components/ui/notice";
import OptionCard from "@/components/ui/option-card";
import { PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";

export default function Consent() {
  return (
    <PatientPage>
      <StepProgress step={1} total={4} label="Consent" />
      <h1 className="text-[34px] font-bold leading-[1.1]">Before we start</h1>
      <Card title="What we collect and why" className="flex flex-col gap-2.5">
        <ul className="list-disc pl-5 leading-relaxed">
          <li>Your details and health history (next two steps)</li>
          <li>Your daily check-in answers</li>
          <li>Readings from your Garmin watch: heart rate, overnight SpO2, sleep and breathing rate</li>
        </ul>
        <p>Your care team reviews them between clinic visits.</p>
        <TextButton className="text-[15px]">Which outside services receive data, and why</TextButton>
      </Card>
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
      <Notice tone="warning">
        <b>No alert does not mean you are well.</b> If you feel worse, contact your care team, or call
        112/108 in an emergency.
      </Notice>
      <ButtonLink href={PATIENT_PATH.DETAILS} size="lg">
        Agree and continue
      </ButtonLink>
      <p className="text-sm leading-[1.45] text-muted">
        You can withdraw consent or ask for your data to be deleted at any time, from Profile.
      </p>
    </PatientPage>
  );
}
