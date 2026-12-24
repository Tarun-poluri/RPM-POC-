import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import {
  CLINIC_ADMIN_PATH,
  DOCTOR_PATH,
  NURSE_PATH,
  PLATFORM_ADMIN_PATH,
  PUBLIC_PATH,
} from "@/utils/constant";

/** Prototype only: lets a reviewer jump to each role. Remove once auth decides the role. */
const ROLE_LINKS = [
  { label: "Nurse", href: NURSE_PATH.HOME },
  { label: "Doctor", href: DOCTOR_PATH.HOME },
  { label: "Clinic admin", href: CLINIC_ADMIN_PATH.HOME },
  { label: "Platform admin", href: PLATFORM_ADMIN_PATH.HOME },
];

export default function StaffCode() {
  return (
    <>
      <Card className="w-full max-w-[440px] p-9!">
        <form className="flex flex-col gap-[18px]">
          <PageHeader title="Enter your login code" subtitle="Second step for priya.nair@clinic.example" />
          <TextField
            label="6-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            defaultValue="305 118"
            className="text-2xl! font-semibold tracking-[0.3em]"
          />
          <ButtonLink href={NURSE_PATH.HOME} size="lg">
            Sign in
          </ButtonLink>
          <p className="text-sm leading-[1.45] text-muted">
            For patient privacy you&apos;re signed out after 30 minutes without activity.{" "}
            <Link href={PUBLIC_PATH.STAFF_LOGIN}>Use a different account</Link>
          </p>
        </form>
      </Card>
      <div className="w-full max-w-[440px] rounded-[14px] border-[1.5px] border-dashed border-dash px-[18px] py-3.5 text-sm leading-relaxed">
        <b>Prototype:</b> each role lands on its own home.
        {ROLE_LINKS.map((role) => (
          <Link key={role.href} href={role.href} className="ml-2 inline-block">
            {role.label}
          </Link>
        ))}
      </div>
    </>
  );
}
