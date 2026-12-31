"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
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
        not_before: ":attribute can't be before the first day",
        within: `Leave out ${BASELINE.MAX_EXCLUDED_DAYS} days at most at a time`,
        not_future: ":attribute can't be after today",
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
      validators: {
        // Both days are "YYYY-MM-DD", which sorts as text. An empty one is caught by "required".
        not_before: { message: "", rule: (value: string, params: string[]) => !params[0] || value >= params[0] },
        within: {
          message: "",
          rule: (value: string, params: string[]) =>
            !params[0] || (Date.parse(value) - Date.parse(params[0])) / 86_400_000 < BASELINE.MAX_EXCLUDED_DAYS,
        },
        not_future: { message: "", rule: (value: string, params: string[]) => value <= params[0] },
      },
    }),
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      // Days can't be put back, so ask first.
      setIsAsking(true);
    } else {
      validator.current.showMessages();
      forceUpdate((prev) => prev + 1);
    }
  };

  const exclude = async () => {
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
        validator.current.visibleFields = [];
      } catch (error) {
        forError((error as Error).message);
      } finally {
        setIsLoading(false);
        setIsAsking(false);
      }
  };

  return (
    <form className="mt-5 flex flex-col gap-3.5 border-t border-line pt-4" onSubmit={submit} noValidate>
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
          hint={validator.current.message("first day", from, `required|not_future:${today}`)}
        />
        <TextField
          label="Last day"
          type="date"
          min={from}
          max={today}
          value={to}
          onChange={(event) => setTo(event.target.value)}
          onBlur={() => validator.current.showMessageFor("last day")}
          hint={validator.current.message("last day", to, `required|not_before:${from}|within:${from}|not_future:${today}`)}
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
      <ConfirmDialog
        open={isAsking}
        title="Exclude these days?"
        message={`${from} to ${to} will be left out of the baseline. This can't be undone.`}
        confirmLabel="Yes, exclude"
        isLoading={isLoading}
        onConfirm={exclude}
        onCancel={() => setIsAsking(false)}
      />
    </form>
  );
}
