"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/form-field";
import { savePatientEmail } from "@/store/actions/staff-patient-action";
import { useAppDispatch } from "@/store/hooks";
import type { PatientEmailFormProps } from "@/types/components/staff-type";
import { forError, forSuccess } from "@/utils/common-service";

/** Adds or corrects the email of a patient who has no login yet. */
export default function PatientEmailForm({ patientId, email: current }: PatientEmailFormProps) {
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
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
    }),
  );
  const [email, setEmail] = useState(current);
  const [isLoading, setIsLoading] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(savePatientEmail(patientId, email.trim()));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        // The page is read on the server, so it is read again.
        router.refresh();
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
    <form className="mt-3.5 flex flex-col gap-2.5 border-t border-line-soft pt-3.5" onSubmit={save} noValidate>
      <TextField
        label="Patient email"
        onBlur={() => validator.current.showMessageFor("patient email")}
        type="email"
        autoComplete="off"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        hint={
          <>
            They have no sign-in yet. They sign up with this email.
            {validator.current.message("patient email", email.trim(), "required|email|max:100")}
          </>
        }
      />
      <Button type="submit" variant="ghost" disabled={isLoading}>
        {isLoading ? "Please wait…" : "Save email"}
      </Button>
    </form>
  );
}
