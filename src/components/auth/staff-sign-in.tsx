"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import { signInStaff } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import { forError, forSuccess, forWarning } from "@/utils/common-service";
import { IDLE_NOTICE_KEY, SESSION_IDLE, SIGNED_OUT_NOTICE_KEY } from "@/utils/constant";

export default function StaffSignIn() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        email: ":attribute must be a valid email address",
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
    }),
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Both fields start empty, whatever the browser kept from before a reload or a step back.
  useEffect(() => {
    const clear = () => {
      formRef.current?.reset();
      setEmail("");
      setPassword("");
    };
    clear();
    window.addEventListener("pageshow", clear);
    return () => window.removeEventListener("pageshow", clear);
  }, []);

  useEffect(() => {
    // A query left by the server's redirect is not for the reader to see.
    window.history.replaceState(null, "", window.location.pathname);
    if (sessionStorage.getItem(IDLE_NOTICE_KEY)) {
      sessionStorage.removeItem(IDLE_NOTICE_KEY);
      forWarning("You were signed out after 30 minutes without activity.", SESSION_IDLE);
    }
    const notice = sessionStorage.getItem(SIGNED_OUT_NOTICE_KEY);
    if (notice) {
      sessionStorage.removeItem(SIGNED_OUT_NOTICE_KEY);
      forSuccess(notice);
    }
  }, []);

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(signInStaff(email, password));
        if (!res.success || !res.data) {
          return;
        }
        forSuccess(res.message);
        router.replace(res.data.next);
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
      <Card className="w-full max-w-[440px] p-9!">
        <form
          ref={formRef}
          className="flex flex-col gap-[18px]"
          onSubmit={signIn}
          autoComplete="off"
          noValidate
        >
          <PageHeader title="Sign in" subtitle="Nurses, doctors and admins." />
          <TextField
            label="Work email"
            onBlur={() => validator.current.showMessageFor("work email")}
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            hint={validator.current.message("work email", email, "required|email")}
          />
          <TextField
            label="Password"
            onBlur={() => validator.current.showMessageFor("password")}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint={validator.current.message("password", password, "required")}
          />
          <Button type="submit" size="lg" disabled={isLoading}>
            {isLoading ? "Please wait…" : "Sign in"}
          </Button>
        </form>
      </Card>
      <p className="text-center text-sm text-muted">
        Patients sign in on RPM check-in with their own email. All patients and readings here are invented test data.
      </p>
    </>
  );
}
