import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import { ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import { PATIENT_PATH } from "@/utils/constant";

export default function PatientSignIn() {
  return (
    <>
      <Header product="check-in" />
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-[22px] px-6 pb-14 pt-12">
        <div>
          <h1 className="text-4xl font-bold leading-[1.1]">Sign in</h1>
          <p className="mt-2 text-lg leading-[1.45] text-muted">
            Use the mobile number your clinic has. We&apos;ll send you a 6-digit code on WhatsApp.
          </p>
        </div>
        <Card>
          <form className="flex flex-col gap-[18px]">
            <TextField
              label="Mobile number"
              prefix="+91"
              inputMode="tel"
              defaultValue="98765 43210"
              hint={
                <>
                  Code sent on WhatsApp to this number. <TextButton>Change number</TextButton>
                </>
              }
            />
            <TextField
              label="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              defaultValue="482917"
              className="text-2xl! font-semibold tracking-[0.4em]"
              hint={
                <>
                  Didn&apos;t get it? You can resend in 0:24, or <TextButton>get it by SMS</TextButton>.
                </>
              }
            />
            <ButtonLink href={PATIENT_PATH.CONSENT} size="lg">
              Sign in
            </ButtonLink>
          </form>
        </Card>
        <Notice tone="info">
          First time? Your nurse creates your account at the clinic and helps you sign in. After that
          you stay signed in on this phone for 30 days.
        </Notice>
        <p className="text-[13px] text-muted">Sample data</p>
      </main>
      <Footer />
    </>
  );
}
