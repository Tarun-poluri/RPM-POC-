"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/form-field";
import KeyValueList from "@/components/ui/key-value-list";
import { saveStartingBaseline } from "@/store/actions/staff-patient-action";
import { useAppDispatch } from "@/store/hooks";
import type { StartingBaselineFormProps } from "@/types/components/doctor-type";
import { forError, forSuccess } from "@/utils/common-service";
import { LIMIT_REASON_MAX } from "@/utils/constant";
import { WHOLE_BETWEEN } from "@/utils/validator-rules";

const CHOOSE = "Choose one";
const emptyForm = { measure: "", value: "", reason: "" };

/** A doctor's value that stands in until the patient's own baseline can be worked out (BR-29). */
export default function StartingBaselineForm({ patientId, starting }: StartingBaselineFormProps) {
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
      validators: { whole_between: WHOLE_BETWEEN },
    }),
  );
  const [form, setForm] = useState(emptyForm);
  const [isLoading, setIsLoading] = useState(false);
  const open = starting.filter((item) => !item.hasOwnBaseline);
  const chosen = open.find((item) => item.measure === form.measure);
  const set = (key: keyof typeof emptyForm, value: string) => setForm({ ...form, [key]: value });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(saveStartingBaseline(patientId, { ...form, value: Number(form.value) }));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        validator.current.hideMessages();
        validator.current.visibleFields = [];
        setForm(emptyForm);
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
    <div className="mt-2 flex flex-col gap-3.5">
      <p className="text-sm text-muted">
        For new patients, such as a stable SpO2 measured in clinic. It is used until their own watch data gives a
        baseline.
      </p>
      <KeyValueList
        items={starting.map((item) => ({
          label: item.label,
          value: item.hasOwnBaseline
            ? "Their own baseline is in use"
            : item.current
              ? `Starting value ${item.current}`
              : "No baseline yet",
        }))}
      />
      {open.length > 0 && (
        <form className="flex flex-col gap-3.5 border-t border-line pt-4" onSubmit={save} noValidate>
          <div className="grid items-start gap-3.5 md:grid-cols-[1fr_1fr_2fr]">
            <SelectField
              label="Measurement"
              options={[CHOOSE, ...open.map((item) => item.label)]}
              value={chosen?.label ?? CHOOSE}
              onChange={(event) => set("measure", open.find((item) => item.label === event.target.value)?.measure ?? "")}
              onBlur={() => validator.current.showMessageFor("measurement")}
              hint={validator.current.message("measurement", chosen ? form.measure : "", "required")}
            />
            <TextField
              label={chosen ? `Starting value (${chosen.unit})` : "Starting value"}
              inputMode="numeric"
              value={form.value}
              onChange={(event) => set("value", event.target.value.replace(/\D/g, ""))}
              onBlur={() => validator.current.showMessageFor("starting value")}
              hint={validator.current.message(
                "starting value",
                form.value,
                chosen ? `required|whole_between:${chosen.min},${chosen.max}` : "required",
              )}
            />
            <TextField
              label="How it was measured"
              value={form.reason}
              onChange={(event) => set("reason", event.target.value)}
              onBlur={() => validator.current.showMessageFor("how it was measured")}
              hint={validator.current.message("how it was measured", form.reason, `required|max:${LIMIT_REASON_MAX}`)}
            />
          </div>
          <div>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Please wait…" : "Save starting baseline"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
