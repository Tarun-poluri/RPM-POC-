import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import StatusIcon from "@/components/ui/status-icon";
import { EMERGENCY_NUMBERS, PATIENT_PATH } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import type { CallNowProps } from "@/types/components/patient-type";

export default function CallNow({ initialData }: CallNowProps) {
  return (
    <PatientPage narrow className="pt-12!">
      <StatusIcon status="warning" label="Warning" size={64} />
      <div>
        <h1 className="text-[38px] font-bold leading-[1.1] text-urgent-dark">Please get help now</h1>
        <p className="mt-2.5 text-[19px] leading-[1.45]">
          Your check-in has a warning sign. Don&apos;t wait for a call back.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {EMERGENCY_NUMBERS.map((number) => (
          <ButtonLink
            key={number}
            href={`tel:${number}`}
            variant="danger"
            size="lg"
            className="min-h-[72px]! text-[22px]!"
          >
            Call {number}
          </ButtonLink>
        ))}
      </div>
      <Card className="flex flex-col items-start gap-3">
        <p className="text-[17px] leading-normal">
          Your check-in has been saved and flagged for your care team. <b>Email them too.</b>
        </p>
        {initialData.clinicEmail && (
          <ButtonLink href={`mailto:${initialData.clinicEmail}`} variant="ghost">
            Email your nurse
          </ButtonLink>
        )}
      </Card>
      <Link href={PATIENT_PATH.HOME} className="self-center font-semibold">
        Back to home
      </Link>
    </PatientPage>
  );
}
