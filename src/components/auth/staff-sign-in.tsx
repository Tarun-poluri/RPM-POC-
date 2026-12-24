import Link from "next/link";
import { ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import { PUBLIC_PATH } from "@/utils/constant";

export default function StaffSignIn() {
  return (
    <>
      <Card className="w-full max-w-[440px] p-9!">
        <form className="flex flex-col gap-[18px]">
          <PageHeader title="Sign in" subtitle="Nurses, doctors and admins." />
          <TextField label="Work email" type="email" defaultValue="priya.nair@clinic.example" />
          <div>
            <TextField label="Password" type="password" defaultValue="sample-password" />
            <TextButton className="mt-1.5 text-sm">Forgot password?</TextButton>
          </div>
          <ButtonLink href={PUBLIC_PATH.STAFF_CODE} size="lg">
            Continue
          </ButtonLink>
          <p className="text-center text-[15px] text-muted">
            Invited by your clinic? <Link href={PUBLIC_PATH.STAFF_INVITE}>Set up your account</Link>
          </p>
        </form>
      </Card>
      <p className="text-center text-sm text-muted">
        Patients sign in on RPM check-in with their phone. Sample data.
      </p>
    </>
  );
}
