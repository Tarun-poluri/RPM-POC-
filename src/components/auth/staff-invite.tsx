import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import { TextField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import { PUBLIC_PATH } from "@/utils/constant";

export default function StaffInvite() {
  return (
    <>
      <Card className="w-full max-w-[520px] p-9!">
        <form className="flex flex-col gap-[18px]">
          <div className="flex flex-col items-start gap-3">
            <Chip tone="info">Invitation</Chip>
            <PageHeader
              title="Join Pulmonary A"
              subtitle="[CLINIC NAME] invited you. Your role and care team come from the invitation."
            />
          </div>
          <dl className="grid gap-2.5 rounded-xl bg-surface px-4 py-3.5 text-[15px] sm:grid-cols-2">
            <div>
              <dt className="text-[13px] text-muted">Role</dt>
              <dd className="font-bold">Nurse</dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">Email</dt>
              <dd className="break-all font-bold">priya.nair@clinic.example</dd>
            </div>
          </dl>
          <TextField label="Full name" defaultValue="Priya Nair" />
          <TextField
            label="Mobile number for alerts"
            inputMode="tel"
            defaultValue="+91 99000 11223"
            hint="Urgent alerts come here on WhatsApp. The Acknowledge button only works from this number."
          />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextField label="Password" type="password" defaultValue="sample-password" />
            <TextField label="Confirm password" type="password" defaultValue="sample-password" />
          </div>
          <p className="text-sm text-muted">
            Next you&apos;ll set up your login code. Every staff account needs one.
          </p>
          <ButtonLink href={PUBLIC_PATH.STAFF_CODE} size="lg">
            Create account
          </ButtonLink>
          <p className="text-center text-[15px] text-muted">
            Already have an account? <Link href={PUBLIC_PATH.STAFF_LOGIN}>Sign in</Link>
          </p>
        </form>
      </Card>
      <p className="text-sm text-muted">Sample data</p>
    </>
  );
}
