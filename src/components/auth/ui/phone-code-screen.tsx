import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import { ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";

interface PhoneCodeScreenProps {
  title: string;
  intro: string;
  submitLabel: string;
  submitHref: string;
  /** Message under the form. */
  notice: string;
  /** Link to the other patient entry screen. */
  alternate: React.ReactNode;
}

/** Mobile number and code form shared by patient sign-in and sign-up. */
export default function PhoneCodeScreen({
  title,
  intro,
  submitLabel,
  submitHref,
  notice,
  alternate,
}: PhoneCodeScreenProps) {
  return (
    <>
      <Header product="check-in" />
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-[22px] px-6 pb-14 pt-12">
        <div>
          <h1 className="text-4xl font-bold leading-[1.1]">{title}</h1>
          <p className="mt-2 text-lg leading-[1.45] text-muted">{intro}</p>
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
            <ButtonLink href={submitHref} size="lg">
              {submitLabel}
            </ButtonLink>
          </form>
        </Card>
        <p className="text-center text-[15px] text-muted">{alternate}</p>
        <Notice tone="info">{notice}</Notice>
        <p className="text-[13px] text-muted">Sample data</p>
      </main>
      <Footer />
    </>
  );
}
