"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/form-field";
import { saveClinicEmail } from "@/store/actions/team-action";
import { useAppDispatch } from "@/store/hooks";
import type { ClinicEmailFormProps } from "@/types/components/clinic-admin-type";
import { forError, forSuccess } from "@/utils/common-service";

/** The email one care team's patients write to. */
export default function ClinicEmailForm({ team }: ClinicEmailFormProps) {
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
  const [email, setEmail] = useState(team.clinicEmail);
  const [isLoading, setIsLoading] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(saveClinicEmail(team.id, email.trim()));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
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
    <form className="flex flex-col gap-2" onSubmit={save} noValidate>
      <TextField
        label={`Clinic email for ${team.name}`}
        onBlur={() => validator.current.showMessageFor("clinic email")}
        type="email"
        autoComplete="off"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        hint={validator.current.message("clinic email", email.trim(), "required|email|max:100")}
      />
      <Button type="submit" variant="ghost" size="sm" disabled={isLoading} aria-label={`Save clinic email for ${team.name}`}>
        {isLoading ? "Please wait…" : "Save"}
      </Button>
    </form>
  );
}
