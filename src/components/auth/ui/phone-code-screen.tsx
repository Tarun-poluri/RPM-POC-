"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import ErrorNotice from "@/components/ui/error-notice";
import { Button, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import { sendCode, verifyCode } from "@/store/actions/auth-action";
import { useValidator } from "@/hooks/use-validator";
import { useAppDispatch } from "@/store/hooks";
import { CODE_PATTERN, MOBILE_PATTERN } from "@/utils/constant";
import type { PhoneCodeScreenProps } from "@/types/components/auth-type";

const COUNTRY_CODE = "91";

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
  const [errorMessage, setErrorMessage] = useState("");

  const requestCode = async () => {debugger
    setIsLoading(true);
    setErrorMessage("");
    try {debugger
      const res = await dispatch(sendCode(mobile, mode));
      if (!res.success) return setErrorMessage(res.message);
      reset();
      setCodeSent(true);
    } catch (error) {debugger
      setErrorMessage((error as Error).message);
    } finally {debugger
      setIsLoading(false);
    }
  };

  const signIn = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await dispatch(verifyCode(mobile, code));
      if (!res.success) return setErrorMessage(res.message);
      if (res.data) router.replace(res.data.next);
    } catch (error) {
      setErrorMessage((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid()) return;
    if (!codeSent) requestCode();
    else signIn();
  };

  const changeNumber = () => {
    reset();
    setCode("");
    setCodeSent(false);
  };

  return (
    <>
      <Header product="check-in" />
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-[22px] px-6 pb-14 pt-12">
        <div>
          <h1 className="text-4xl font-bold leading-[1.1]">{title}</h1>
          <p className="mt-2 text-lg leading-[1.45] text-muted">{intro}</p>
        </div>
        <Card>
          <form className="flex flex-col gap-[18px]" onSubmit={handleSubmit} noValidate>
            <TextField
              label="Mobile number"
              prefix={`+${COUNTRY_CODE}`}
              inputMode="tel"
              autoComplete="tel-national"
              maxLength={10}
              readOnly={codeSent}
              value={mobile}
              onChange={(event) => setMobile(event.target.value.replace(/\D/g, ""))}
              hint={
                <>
                  {codeSent && <TextButton onClick={changeNumber}>Change number</TextButton>}
                  {message("mobile number", mobile, ["required", { regex: MOBILE_PATTERN }])}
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
                    {message("code", code, ["required", { regex: CODE_PATTERN }])}
                  </>
                }
              />
            )}
            <ErrorNotice message={errorMessage} />
            <Button type="submit" size="lg" disabled={isLoading}>
              {isLoading ? "Please wait…" : codeSent ? submitLabel : "Send code"}
            </Button>
          </form>
        </Card>
        <p className="text-center text-[15px] text-muted">{alternate}</p>
        <Notice tone="info">{notice}</Notice>
      </main>
      <Footer />
    </>
  );
}
