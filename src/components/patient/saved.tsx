import Card from "@/components/ui/card";
import KeyValueList from "@/components/ui/key-value-list";
import Notice from "@/components/ui/notice";
import StatusIcon from "@/components/ui/status-icon";
import { PATIENT_PATH } from "@/utils/constant";
import type { KeyValue } from "@/types/ui-type";
import PatientPage from "./ui/patient-page";
import StepActions from "./ui/step-actions";

interface SavedProps {
  answers: KeyValue[];
}

export default function Saved({ answers }: SavedProps) {
  return (
    <PatientPage className="gap-[22px]! pt-12!" footnote="Sample data">
      <StatusIcon status="success" label="Saved" size={64} />
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">Thank you. Your check-in is saved.</h1>
        <p className="mt-2 text-lg text-muted">Your care team can see it.</p>
      </div>
      <Card>
        <KeyValueList items={answers} />
      </Card>
      <Notice tone="info">Next check-in: tomorrow at 9:00 am. We&apos;ll send the link on WhatsApp.</Notice>
      <StepActions
        nextHref={PATIENT_PATH.HOME}
        nextLabel="Back to home"
        backHref={PATIENT_PATH.PROGRESS}
        backLabel="See my progress"
      />
    </PatientPage>
  );
}
