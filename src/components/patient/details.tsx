import Card from "@/components/ui/card";
import { SelectField, TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import { PATIENT_PATH } from "@/utils/constant";
import type { Patient } from "@/utils/mock-data/patient";
import PatientPage from "./ui/patient-page";
import StepActions from "./ui/step-actions";
import StepProgress from "./ui/step-progress";

interface DetailsProps {
  patient: Patient;
  reminderTimes: string[];
}

export default function Details({ patient, reminderTimes }: DetailsProps) {
  return (
    <PatientPage footnote="Sample data">
      <StepProgress step={2} total={4} label="Your details" />
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">Check your details</h1>
        <p className="mt-2 text-[17px] text-muted">
          Your nurse filled these in. Change anything that&apos;s wrong.
        </p>
      </div>
      <Card>
        <form className="flex flex-col gap-[18px]">
          <TextField label="Full name" defaultValue={patient.name} />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextField label="Date of birth" defaultValue={patient.dateOfBirth} />
            <SelectField label="Gender" options={["Female", "Male", "Other", "Prefer not to say"]} />
          </div>
          <TextField label="City or town" defaultValue={patient.city} />
          <TextField
            label="Phone (WhatsApp)"
            defaultValue={patient.phone}
            readOnly
            hint="To change it, you'll need a new login code."
          />
          <SelectField
            label="Daily reminder time"
            options={reminderTimes}
            hint="We'll send your check-in link on WhatsApp at this time."
          />
        </form>
      </Card>
      <Card>
        <form className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-bold">
              Family member who helps you <span className="font-normal text-muted">(optional)</span>
            </h2>
            <p className="mt-1 text-sm text-muted">Your nurse can call them if they can&apos;t reach you.</p>
          </div>
          <TextField label="Name" defaultValue={patient.family.name} />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextField label="Relationship" defaultValue={patient.family.relationship} />
            <TextField label="Phone" defaultValue={patient.family.phone} />
          </div>
        </form>
      </Card>
      <Notice tone="info">
        <b>{patient.code}</b> is your patient code. Messages about you use this code, not your name.
      </Notice>
      <StepActions nextHref={PATIENT_PATH.HEALTH} nextLabel="Continue" backHref={PATIENT_PATH.CONSENT} />
    </PatientPage>
  );
}
