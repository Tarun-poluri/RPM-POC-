"use client";

import { isValidPhoneNumber } from "libphonenumber-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { SelectField, TextField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import PhoneField from "@/components/ui/phone-field";
import { signUpStaff } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import type { AdminSignUpInput } from "@/types/team-type";
import { forError, forSuccess } from "@/utils/common-service";
import { ADMIN_SIGNUP_ROLES, MOBILE_PATTERN, PASSWORD_PATTERN, PUBLIC_PATH, STAFF_ROLE_LABELS } from "@/utils/constant";

const CHOOSE = "Choose one";

export default function StaffSignUp() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const validator = useRef(
    new SimpleReactValidator({
      messages: {
        required: ":attribute is required",
        email: ":attribute must be a valid email address",
        max: ":attribute is too long",
        in: ":attribute must match the password",
        person_name: ":attribute must be at least 2 letters, with no numbers",
        mobile: ":attribute must be a valid number for the chosen country",
        password_strength: ":attribute must be at least 8 characters, with a letter and a number",
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
      validators: {
        person_name: { message: "", rule: (value: string) => /^\p{L}[\p{L}\p{M} .'-]+$/u.test(value.trim()) },
        // India: 10 digits starting 6 to 9. Other countries: the numbering plan.
        mobile: {
          message: "",
          rule: (value: string) =>
            value.startsWith("+91") ? MOBILE_PATTERN.test(value.slice(3)) : isValidPhoneNumber(value),
        },
        password_strength: { message: "", rule: (value: string) => PASSWORD_PATTERN.test(value) },
      },
    }),
  );
  const [, forceUpdate] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [form, setForm] = useState<AdminSignUpInput>({
    name: "",
    email: "",
    mobile: "",
    password: "",
    role: "",
    setupCode: "",
  });
  const set = (key: keyof AdminSignUpInput, value: string) => setForm({ ...form, [key]: value });
  // Compared here, as a password may hold the characters that separate validator rules.
  const match = confirmPassword && (confirmPassword === form.password ? "match" : "differs");

  const signUp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(signUpStaff(form));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        router.replace(PUBLIC_PATH.STAFF_LOGIN);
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
      <Card className="w-full max-w-[520px] p-9!">
        <form className="flex flex-col gap-[18px]" onSubmit={signUp} noValidate>
          <PageHeader title="Create an admin account" subtitle="Clinic and platform admins. You need the setup code." />
          <TextField
            label="Full name"
            onBlur={() => validator.current.showMessageFor("full name")}
            autoComplete="name"
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            hint={validator.current.message("full name", form.name, "required|person_name|max:100")}
          />
          <TextField
            label="Work email"
            onBlur={() => validator.current.showMessageFor("work email")}
            type="email"
            autoComplete="username"
            value={form.email}
            onChange={(event) => set("email", event.target.value)}
            hint={validator.current.message("work email", form.email, "required|email|max:100")}
          />
          <PhoneField
            label="Mobile number"
            onBlur={() => validator.current.showMessageFor("mobile number")}
            value={form.mobile}
            onChange={(mobile) => set("mobile", mobile)}
            hint={validator.current.message("mobile number", form.mobile, "required|mobile")}
          />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextField
              label="Password"
              onBlur={() => validator.current.showMessageFor("password")}
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => set("password", event.target.value)}
              hint={validator.current.message("password", form.password, "required|password_strength")}
            />
            <TextField
              label="Confirm password"
              onBlur={() => validator.current.showMessageFor("confirm password")}
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              hint={validator.current.message("confirm password", match, "required|in:match")}
            />
          </div>
          <SelectField
            label="Role"
            onBlur={() => validator.current.showMessageFor("role")}
            options={[CHOOSE, ...ADMIN_SIGNUP_ROLES.map((role) => STAFF_ROLE_LABELS[role])]}
            value={STAFF_ROLE_LABELS[form.role as keyof typeof STAFF_ROLE_LABELS] ?? CHOOSE}
            onChange={(event) =>
              set("role", ADMIN_SIGNUP_ROLES.find((role) => STAFF_ROLE_LABELS[role] === event.target.value) ?? "")
            }
            hint={validator.current.message("role", form.role, "required")}
          />
          <TextField
            label="Setup code"
            onBlur={() => validator.current.showMessageFor("setup code")}
            type="password"
            autoComplete="off"
            value={form.setupCode}
            onChange={(event) => set("setupCode", event.target.value)}
            hint={validator.current.message("setup code", form.setupCode, "required")}
          />
          <Button type="submit" size="lg" disabled={isLoading}>
            {isLoading ? "Please wait…" : "Create account"}
          </Button>
          <p className="text-center text-[15px] text-muted">
            Already have an account? <Link href={PUBLIC_PATH.STAFF_LOGIN}>Sign in</Link>
          </p>
        </form>
      </Card>
      <p className="text-center text-sm text-muted">
        Nurses and doctors don&apos;t sign up. Your clinic admin creates the account.
      </p>
    </>
  );
}
