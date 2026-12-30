"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReducer, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import { startStaffEnrolment, verifyStaffCode } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import type { StaffCodeProps } from "@/types/components/auth-type";
import type { StaffEnrolment } from "@/types/staff-type";
import { forError, forSuccess } from "@/utils/common-service";
import { PUBLIC_PATH, REDIRECT_PARAM } from "@/utils/constant";
import { safeRedirect } from "@/utils/safe-redirect";

export default function StaffCode({ email, isSetUp }: StaffCodeProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [validator] = useState(
    () =>
      new SimpleReactValidator({
        element: (text: string) => (
          <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
            {text}
          </span>
        ),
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
  const [code, setCode] = useState("");
  const [enrolment, setEnrolment] = useState<StaffEnrolment | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const asksCode = isSetUp || !!enrolment;

  const setUp = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(startStaffEnrolment());
      if (!res.success || !res.data) {
        return;
      }
      setEnrolment(res.data);
      forSuccess(res.message);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid()) {
      return;
    }
    setIsLoading(true);
    try {
      const res = await dispatch(verifyStaffCode(code.replace(/\s/g, "")));
      if (!res.success || !res.data) {
        return;
      }
      forSuccess(res.message);
      // Back to the page they asked for, if it belongs to their role.
      const root = res.data.next.slice(0, res.data.next.indexOf("/", 1));
      const back = safeRedirect(new URLSearchParams(window.location.search).get(REDIRECT_PARAM), root);
      router.replace(back ?? res.data.next);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-[440px] p-9!">
      <form className="flex flex-col gap-[18px]" onSubmit={verify} noValidate>
        <PageHeader
          title={isSetUp ? "Enter your login code" : "Set up your login code"}
          subtitle={`Second step for ${email}`}
        />
        {!asksCode && (
          <>
            <p className="text-[15px] leading-normal text-muted">
              Every staff account needs a code from an authenticator app on your phone.
            </p>
            <Button size="lg" onClick={setUp} disabled={isLoading}>
              {isLoading ? "Please wait…" : "Set up authenticator app"}
            </Button>
          </>
        )}
        {enrolment && (
          <div className="flex flex-col items-center gap-3">
            <p className="text-[15px] leading-normal text-muted">
              Scan this with your authenticator app, or type the key into it. Then enter the code it shows.
            </p>
            <Image src={enrolment.qrCode} alt="QR code for your authenticator app" width={180} height={180} />
            <code className="break-all text-center text-sm font-semibold" data-testid="totp-secret">
              {enrolment.secret}
            </code>
          </div>
        )}
        {asksCode && (
          <>
            <TextField
              label="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className="text-2xl! font-semibold tracking-[0.3em]"
              hint={message("6-digit code", code.replace(/\s/g, ""), "required|regex:^\\d{6}$")}
            />
            <Button type="submit" size="lg" disabled={isLoading}>
              {isLoading ? "Please wait…" : "Sign in"}
            </Button>
          </>
        )}
        <p className="text-sm leading-[1.45] text-muted">
          For patient privacy you&apos;re signed out after 30 minutes without activity.{" "}
          <Link href={PUBLIC_PATH.STAFF_LOGIN}>Use a different account</Link>
        </p>
      </form>
    </Card>
  );
}
