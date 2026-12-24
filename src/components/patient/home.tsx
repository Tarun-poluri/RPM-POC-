import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import WatchIcon from "./ui/watch-icon";
import { CLINIC_PHONE, EMERGENCY_NUMBERS, PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";

interface HomeProps {
  firstName: string;
  week: { label: string; value: string }[];
}

export default function Home({ firstName, week }: HomeProps) {
  return (
    <PatientPage title={`Good morning, ${firstName}`} subtitle="Thursday 17 December" footnote="Sample data">
      <section className="flex flex-col gap-[18px] rounded-[18px] bg-navy p-[26px] text-white">
        <div>
          <p className="text-[15px] font-semibold text-sky">Today&apos;s check-in</p>
          <p className="mt-1 text-[28px] font-bold">Not done yet</p>
          <p className="mt-1 text-on-navy">4 questions · takes under a minute</p>
        </div>
        <ButtonLink href={PATIENT_PATH.CHECKIN} variant="sky" size="lg">
          Start check-in
        </ButtonLink>
      </section>
      <Card className="flex items-center gap-3.5">
        <WatchIcon />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold">Watch synced at 06:40 today</p>
          <p className="mt-0.5 text-sm text-muted">Garmin · linked</p>
        </div>
        <Chip tone="ok">Working</Chip>
      </Card>
      <Card
        title="This week"
        aside={
          <Link href={PATIENT_PATH.PROGRESS} className="text-[15px] font-semibold">
            See my progress
          </Link>
        }
      >
        <ul className="mt-2 divide-y divide-line-soft">
          {week.map((item) => (
            <li key={item.label} className="flex justify-between gap-3 py-3.5">
              <span>{item.label}</span>
              <b>{item.value}</b>
            </li>
          ))}
          <li className="flex items-center justify-between gap-3 py-3.5">
            <span>Your readings</span>
            <Chip tone="ok">Within your usual range</Chip>
          </li>
        </ul>
      </Card>
      <Card title="Need help?" className="flex flex-col gap-3">
        <p className="leading-normal">
          Your care team reviews your check-ins and readings. <b>No alert does not mean you are well.</b>{" "}
          If you feel worse, call your nurse.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <ButtonLink href={`tel:${CLINIC_PHONE}`} variant="ghost">
            Call your nurse
          </ButtonLink>
          <ButtonLink href={`tel:${EMERGENCY_NUMBERS[0]}`} variant="danger">
            Emergency: call {EMERGENCY_NUMBERS[0]}
          </ButtonLink>
        </div>
      </Card>
    </PatientPage>
  );
}
