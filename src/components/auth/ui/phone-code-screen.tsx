"use client";

import Image from "next/image";
import { isValidPhoneNumber } from "libphonenumber-js";
import { useRouter } from "next/navigation";
import { useReducer, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import PhoneField from "@/components/ui/phone-field";
import { Button, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import { sendCode, verifyCode } from "@/store/actions/auth-action";
import { forError, forSuccess } from "@/utils/common-service";
import { useAppDispatch } from "@/store/hooks";
import { REDIRECT_PARAM, MOBILE_PATTERN } from "@/utils/constant";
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
  const [validator] = useState(
    () =>
      new SimpleReactValidator({
        element: (text: string) => (
          <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
            {text}
          </span>
        ),
        validators: {
          // India: 10 digits starting 6 to 9. Other countries: the numbering plan.
          mobile: {
            message: "",
            rule: (value: string) =>
              value.startsWith("+91") ? MOBILE_PATTERN.test(value.slice(3)) : isValidPhoneNumber(value),
          },
        },
      }),
  );
  // The validator changes without React knowing, so the screen is redrawn by hand. Reading
  // `version` in the messages makes the React Compiler run them again.
  const [version, forceUpdate] = useReducer((count: number) => count + 1, 0);
  const message = (label: string, value: unknown, rules: string) =>
    version >= 0
      ? validator.message(label, value, rules, {
          messages: {
            required: `${label} is required`,
            mobile: `${label} must be a valid number for the chosen country`,
            regex: `${label} must be 6 digits`,
          },
        })
      : null;
  const isValid = () => {
    if (validator.allValid()) {
      return true;
    }
    validator.showMessages();
    forceUpdate();
    return false;
  };
  /** Forgets the fields and hides their messages. */
  const reset = () => {
    validator.purgeFields();
    validator.hideMessages();
    forceUpdate();
  };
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
                        {message("6-digit code", code, "required|regex:^\\d{6}$")}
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
