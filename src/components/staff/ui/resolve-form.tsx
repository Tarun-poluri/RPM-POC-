"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import ChoiceRow from "@/components/ui/choice-row";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { TextAreaField } from "@/components/ui/form-field";
import { resolveAlert } from "@/store/actions/staff-alert-action";
import { useAppDispatch } from "@/store/hooks";
import type { ResolveFormProps } from "@/types/components/staff-type";
import { forError, forSuccess } from "@/utils/common-service";
import { ALERT_OUTCOMES, LIMITS } from "@/utils/constant";

/** One outcome and an optional note. Only the owner sees this. */
export default function ResolveForm({ alertId }: ResolveFormProps) {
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
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [isAsking, setIsAsking] = useState(false);
  const chosen = ALERT_OUTCOMES.find((item) => item.value === outcome)?.label ?? "";

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsAsking(true);
    } else {
      validator.current.showMessages();
      forceUpdate((prev) => prev + 1);
    }
  };

  const resolve = async () => {
      setIsLoading(true);
      try {
        const res = await dispatch(resolveAlert(alertId, { outcome, note }));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
      } catch (error) {
        forError((error as Error).message);
      } finally {
        setIsLoading(false);
        setIsAsking(false);
      }
  };

  return (
    <form className="flex flex-col gap-2.5" onSubmit={submit} noValidate>
      <fieldset>
        <legend className="sr-only">Outcome</legend>
        {ALERT_OUTCOMES.map((item) => (
          <ChoiceRow
            key={item.value}
            type="radio"
            name="outcome"
            label={item.label}
            checked={outcome === item.value}
            onChange={() => setOutcome(item.value)}
          />
        ))}
        {validator.current.message("outcome", outcome, "required")}
      </fieldset>
      <TextAreaField
        label="Note (optional)"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        onBlur={() => validator.current.showMessageFor("note")}
        hint={validator.current.message("note", note, `max:${LIMITS.NOTE}`)}
      />
      <Button type="submit" size="lg" disabled={isLoading}>
        {isLoading ? "Please wait…" : "Resolve alert"}
      </Button>
      <ConfirmDialog
        open={isAsking}
        title="Resolve this alert?"
        message={`Outcome: ${chosen}. A resolved alert can't be reopened.`}
        confirmLabel="Yes, resolve"
        isLoading={isLoading}
        onConfirm={resolve}
        onCancel={() => setIsAsking(false)}
      />
    </form>
  );
}
