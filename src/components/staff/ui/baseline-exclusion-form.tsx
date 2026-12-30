"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/form-field";
import { excludeBaselineDays } from "@/store/actions/staff-patient-action";
import { useAppDispatch } from "@/store/hooks";
import type { BaselineExclusionFormProps } from "@/types/components/staff-type";
import { forError, forSuccess } from "@/utils/common-service";
import { BASELINE } from "@/utils/constant";

export default function BaselineExclusionForm({ patientId, today }: BaselineExclusionFormProps) {
  const dispatch = useAppDispatch();
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        max: ":attribute is too long",
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
    }),
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const exclude = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(excludeBaselineDays(patientId, { from, to, reason }));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        setFrom("");
        setTo("");
        setReason("");
        validator.current.hideMessages();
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
    <form className="mt-5 flex flex-col gap-3.5 border-t border-line pt-4" onSubmit={exclude} noValidate>
      <h3 className="font-semibold">Exclude days from baseline</h3>
      <p className="text-sm text-muted">For unusual days, such as a known illness or a hospital stay.</p>
      <div className="grid items-start gap-3.5 md:grid-cols-[1fr_1fr_2fr]">
        <TextField
          label="First day"
          type="date"
          max={today}
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          onBlur={() => validator.current.showMessageFor("first day")}
          hint={validator.current.message("first day", from, "required")}
        />
        <TextField
          label="Last day"
          type="date"
          min={from}
          max={today}
          value={to}
          onChange={(event) => setTo(event.target.value)}
          onBlur={() => validator.current.showMessageFor("last day")}
          hint={validator.current.message("last day", to, "required")}
        />
        <TextField
          label="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          onBlur={() => validator.current.showMessageFor("reason")}
          hint={validator.current.message("reason", reason, `required|max:${BASELINE.REASON_MAX}`)}
        />
      </div>
      <div>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Please wait…" : "Exclude days"}
        </Button>
      </div>
    </form>
  );
}
