"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import Footer from "@/components/hoc/footer";
import Header from "@/components/hoc/header";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import { signInPatient, signUpPatient } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import type { PatientAuthScreenProps } from "@/types/components/auth-type";
import { forError, forSuccess } from "@/utils/common-service";
import { PASSWORD_PATTERN, REDIRECT_PARAM, SIGNED_OUT_NOTICE_KEY } from "@/utils/constant";
import { ROLE_ROUTES } from "@/utils/roles";
import { safeRedirect } from "@/utils/safe-redirect";

/** Email and password form shared by patient sign-in and sign-up. */
export default function PatientAuthScreen({ mode, title, intro, submitLabel, notice, alternate }: PatientAuthScreenProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        email: ":attribute must be a valid email address",
        max: ":attribute is too long",
        in: ":attribute must match the password",
        password_strength: ":attribute must be at least 8 characters, with a letter and a number",
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
      validators: {
        password_strength: { message: "", rule: (value: string) => PASSWORD_PATTERN.test(value) },
      },
    }),
  );
  const isSignUp = mode === "signup";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  // Compared here, as a password may hold the characters that separate validator rules.
  const match = confirmPassword && (confirmPassword === password ? "match" : "differs");

  useEffect(() => {
    const signedOut = sessionStorage.getItem(SIGNED_OUT_NOTICE_KEY);
    if (signedOut) {
      sessionStorage.removeItem(SIGNED_OUT_NOTICE_KEY);
      forSuccess(signedOut);
    }
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const action = isSignUp ? signUpPatient : signInPatient;
        const res = await dispatch(action(email.trim(), password));
        if (!res.success || !res.data) {
          return;
        }
        forSuccess(res.message);
        // Back to the page they asked for, unless consent or setup still comes first.
        const asked = new URLSearchParams(window.location.search).get(REDIRECT_PARAM);
        const back = safeRedirect(asked, ROLE_ROUTES.patient.root);
        router.replace(res.data.next === ROLE_ROUTES.patient.home && back ? back : res.data.next);
      } catch (error) {
        forError((error as Error).message);
      } finally {
        setIsLoading(false);
      }
    } else {
      validator.current.showMessages();
      forceUpdate((prev) => prev + 1);
    }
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
              <form className="flex flex-col gap-[18px]" onSubmit={submit} noValidate>
                <TextField
                  label="Email"
                  onBlur={() => validator.current.showMessageFor("email")}
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  hint={validator.current.message("email", email.trim(), "required|email|max:100")}
                />
                <TextField
                  label="Password"
                  onBlur={() => validator.current.showMessageFor("password")}
                  type="password"
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  hint={validator.current.message(
                    "password",
                    password,
                    isSignUp ? "required|password_strength" : "required",
                  )}
                />
                {isSignUp && (
                  <TextField
                    label="Confirm password"
                    onBlur={() => validator.current.showMessageFor("confirm password")}
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    hint={validator.current.message("confirm password", match, "required|in:match")}
                  />
                )}
                <Button type="submit" size="lg" disabled={isLoading}>
                  {isLoading ? "Please wait…" : submitLabel}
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
