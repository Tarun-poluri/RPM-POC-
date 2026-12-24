import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { SelectField } from "@/components/ui/form-field";
import { PATIENT_PATH, PUBLIC_PATH } from "@/utils/constant";
import type { Patient } from "@/utils/mock-data/patient";
import PatientPage from "./ui/patient-page";
import ProfileRow from "./ui/profile-row";

interface ProfileProps {
  patient: Patient;
  reminderTimes: string[];
}

export default function Profile({ patient, reminderTimes }: ProfileProps) {
  const { family } = patient;
  return (
    <PatientPage title="Profile" footnote="Sample data">
      <Card className="flex items-center gap-4">
        <span className="flex size-14 flex-none items-center justify-center rounded-full bg-info-soft text-xl font-bold">
          {patient.initials}
        </span>
        <div className="min-w-0">
          <p className="text-xl font-bold">{patient.name}</p>
          <p className="mt-0.5 text-[15px] text-muted">
            Patient code {patient.code} · {patient.careTeam}
          </p>
        </div>
      </Card>
      <Card className="divide-y divide-line-soft py-1!">
        <ProfileRow
          href={PATIENT_PATH.DETAILS}
          title="Your details"
          detail={`${patient.dateOfBirth} · ${patient.city} · ${patient.phone}`}
        />
        <ProfileRow
          href={PATIENT_PATH.HEALTH}
          title="Your health"
          detail={`COPD · ${patient.medicines.length} medicines · your doctor checks changes`}
        />
        <ProfileRow
          href={PATIENT_PATH.DETAILS}
          title="Family member who helps you"
          detail={`${family.name} (${family.relationship.toLowerCase()}) · ${family.phone}`}
        />
      </Card>
      <Card title="Settings" className="flex flex-col gap-[18px]">
        <SelectField
          label="Daily reminder time"
          options={reminderTimes}
          hint="Your check-in link arrives on WhatsApp at this time."
        />
        <div className="flex flex-wrap items-center gap-3 border-t border-line-soft pt-4">
          <div className="flex-[1_1_240px]">
            <p className="font-semibold">Garmin watch</p>
            <p className="mt-0.5 text-[15px] text-muted">Linked · last synced 06:40 today</p>
          </div>
          <ButtonLink href={PATIENT_PATH.WATCH} variant="ghost" size="sm">
            Link again
          </ButtonLink>
        </div>
      </Card>
      <Card title="Consent and your data" className="flex flex-col gap-3.5">
        <ul className="list-disc pl-5 leading-relaxed">
          <li>Monitoring: agreed on 2 Dec 2026</li>
          <li>Sharing with your care team: agreed on 2 Dec 2026</li>
        </ul>
        <Link href={PATIENT_PATH.CONSENT} className="font-semibold">
          What we collect and why
        </Link>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="ghost" size="sm">Withdraw consent</Button>
          <Button variant="ghost" size="sm">Ask to delete my data</Button>
        </div>
        <p className="text-sm text-muted">Both ask for a new login code first. Complaints: [GRIEVANCE CONTACT].</p>
      </Card>
      <ButtonLink href={PUBLIC_PATH.LOGIN} variant="ghost" size="lg">
        Sign out
      </ButtonLink>
    </PatientPage>
  );
}
