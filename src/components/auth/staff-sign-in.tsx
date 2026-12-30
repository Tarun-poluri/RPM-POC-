"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import { useValidator } from "@/hooks/use-validator";
import { signInStaff } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import { forError, forSuccess, forWarning } from "@/utils/common-service";
import { PUBLIC_PATH, REDIRECT_PARAM, SESSION_ENDED_PARAM, SESSION_IDLE } from "@/utils/constant";

export default function StaffSignIn() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { message, isValid } = useValidator();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get(SESSION_ENDED_PARAM) === SESSION_IDLE) {
      forWarning("You were signed out after 30 minutes without activity.", SESSION_IDLE);
    }
  }, []);

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid()) {
      return;
    }
    setIsLoading(true);
    try {
      const res = await dispatch(signInStaff(email, password));
      if (!res.success || !res.data) {
        return;
      }
      forSuccess(res.message);
      // The page they asked for is carried on to the code screen.
      const back = new URLSearchParams(window.location.search).get(REDIRECT_PARAM);
      router.replace(back ? `${res.data.next}?${REDIRECT_PARAM}=${encodeURIComponent(back)}` : res.data.next);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Card className="w-full max-w-[440px] p-9!">
        <form className="flex flex-col gap-[18px]" onSubmit={signIn} noValidate>
          <PageHeader title="Sign in" subtitle="Nurses, doctors and admins." />
          <TextField
            label="Work email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            hint={message("Work email", email, "required|email")}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint={message("Password", password, "required")}
          />
          <Button type="submit" size="lg" disabled={isLoading}>
            {isLoading ? "Please wait…" : "Sign in"}
          </Button>
          <p className="text-center text-[15px] text-muted">
            Invited by your clinic? <Link href={PUBLIC_PATH.STAFF_INVITE}>Set up your account</Link>
          </p>
        </form>
      </Card>
      <p className="text-center text-sm text-muted">
        Patients sign in on RPM check-in with their phone. Staff screens show sample data.
      </p>
    </>
  );
}
