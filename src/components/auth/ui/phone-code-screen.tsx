"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import PhoneField from "@/components/ui/phone-field";
import { Button, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import { sendCode, verifyCode } from "@/store/actions/auth-action";
import { forError, forSuccess } from "@/utils/common-service";
import { useValidator } from "@/hooks/use-validator";
import { useAppDispatch } from "@/store/hooks";
import { REDIRECT_PARAM } from "@/utils/constant";
import { ROLE_ROUTES } from "@/utils/roles";
import { safeRedirect } from "@/utils/safe-redirect";
import type { PhoneCodeScreenProps } from "@/types/components/auth-type";

/** Mobile number and code form shared by patient sign-in and sign-up. */
export default function PhoneCodeScreen({
  mode,
  title,
  intro,
  submitLabel,
  notice,
  alternate,
}: PhoneCodeScreenProps) {
  const router = useRouter();
  const { message, isValid, reset } = useValidator();
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);

  const requestCode = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(sendCode(mobile, mode));
      if (!res.success) {
        return;
      }
      forSuccess(res.message);
      reset();
      setCodeSent(true);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const signIn = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(verifyCode(mobile, code));
      if (!res.success) {
        return;
      }
      forSuccess(res.message);
      if (!res.data) {
        return;
      }
      // Back to the page they asked for, unless consent or setup still comes first.
      const asked = new URLSearchParams(window.location.search).get(REDIRECT_PARAM);
      const back = safeRedirect(asked, ROLE_ROUTES.patient.root);
      router.replace(res.data.next === ROLE_ROUTES.patient.home && back ? back : res.data.next);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid()) {
      return;
    }
    if (!codeSent) {
      requestCode();
    } else {
      signIn();
    }
  };

  const changeNumber = () => {
    reset();
    setCode("");
    setCodeSent(false);
  };

  return (
    <>
      <Header product="check-in" />
      <main className="grid flex-1 lg:grid-cols-2">
        <div className="hidden items-center justify-center bg-navy p-10 lg:flex">
          {/* Decorative, so it has no description. */}
          <Image src="/images/patient-check-in.svg" alt="" width={560} height={560} priority />
        </div>
        <div className="flex items-center justify-center px-6 py-12">
          <div className="flex w-full max-w-[480px] flex-col gap-[22px]">
            <div>
              <h1 className="text-4xl font-bold leading-[1.1]">{title}</h1>
                <p className="mt-2 text-lg leading-[1.45] text-muted">{intro}</p>
            </div>
            <Card>
              <form className="flex flex-col gap-[18px]" onSubmit={handleSubmit} noValidate>
                <PhoneField
                  label="Mobile number"
                  readOnly={codeSent}
                  value={mobile}
                  onChange={setMobile}
                  hint={
                    <>
                      {codeSent && <TextButton onClick={changeNumber}>Change number</TextButton>}
                      {message("Mobile number", mobile, "required|mobile")}
                    </>
                  }
                />
                {codeSent && (
                  <TextField
                    label="6-digit code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                    className="text-2xl! font-semibold tracking-[0.4em]"
                    hint={
                      <>
                        Didn&apos;t get it?{" "}
                        <TextButton onClick={requestCode} disabled={isLoading}>
                          Send it again
                        </TextButton>
                        {message("6-digit code", code, "required|otp")}
                      </>
                    }
                  />
                )}
                <Button type="submit" size="lg" disabled={isLoading}>
                  {isLoading ? "Please wait…" : codeSent ? submitLabel : "Send code"}
                </Button>
              </form>
            </Card>
            <p className="text-center text-[15px] text-muted">{alternate}</p>
            <Notice tone="info">{notice}</Notice>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
