"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import fieldError from "@/components/clinic-admin/ui/field-error";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/form-field";
import { addShift } from "@/store/actions/on-call-action";
import { useAppDispatch } from "@/store/hooks";
import type { ShiftFormProps } from "@/types/components/clinic-admin-type";
import type { NewShiftInput } from "@/types/on-call-type";
import { forError, forSuccess } from "@/utils/common-service";

const CHOOSE = "Choose one";
const EMPTY_FORM: NewShiftInput = { staffId: "", startsAt: "", endsAt: "" };

/** Who is on call and when (FEAT-14 1). */
export default function ShiftForm({ staff }: ShiftFormProps) {
  const dispatch = useAppDispatch();
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: { required: ":attribute is required", ends_after: ":attribute must be after the start" },
      element: fieldError,
      validators: {
        // Both are "YYYY-MM-DDTHH:mm", which sorts as text.
        ends_after: { message: "", rule: (value: string, params: string[]) => !params[0] || value > params[0] },
      },
    }),
  );
  const [form, setForm] = useState(EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(false);
  const set = (key: keyof NewShiftInput, value: string) => setForm({ ...form, [key]: value });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(addShift(form));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        validator.current.hideMessages();
        validator.current.visibleFields = [];
        setForm(EMPTY_FORM);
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
    <form className="mt-3.5 flex flex-col gap-3.5" onSubmit={save} noValidate>
      <SelectField
        label="Nurse or doctor"
        onBlur={() => validator.current.showMessageFor("nurse or doctor")}
        options={[CHOOSE, ...staff.map((person) => person.label)]}
        value={staff.find((person) => person.id === form.staffId)?.label ?? CHOOSE}
        onChange={(event) => set("staffId", staff.find((person) => person.label === event.target.value)?.id ?? "")}
        hint={validator.current.message("nurse or doctor", form.staffId, "required")}
      />
      <TextField
        label="Starts (India time)"
        type="datetime-local"
        onBlur={() => validator.current.showMessageFor("start")}
        value={form.startsAt}
        onChange={(event) => set("startsAt", event.target.value)}
        hint={validator.current.message("start", form.startsAt, "required")}
      />
      <TextField
        label="Ends (India time)"
        type="datetime-local"
        onBlur={() => validator.current.showMessageFor("end")}
        value={form.endsAt}
        onChange={(event) => set("endsAt", event.target.value)}
        hint={validator.current.message("end", form.endsAt, `required|ends_after:${form.startsAt}`)}
      />
      <Button type="submit" disabled={isLoading}>
        {isLoading ? "Please wait…" : "Add shift"}
      </Button>
    </form>
  );
}
