"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import fieldError from "@/components/clinic-admin/ui/field-error";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/form-field";
import { addHoliday } from "@/store/actions/on-call-action";
import { useAppDispatch } from "@/store/hooks";
import type { HolidayFormProps } from "@/types/components/clinic-admin-type";
import type { NewHolidayInput } from "@/types/on-call-type";
import { forError, forSuccess } from "@/utils/common-service";
import { HOLIDAY_NAME_LIMIT } from "@/utils/constant";

const EMPTY_FORM: NewHolidayInput = { day: "", name: "" };

/** A day Review alerts wait through (FEAT-14 6). */
export default function HolidayForm({ today }: HolidayFormProps) {
  const dispatch = useAppDispatch();
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        min: ":attribute must be at least 2 characters",
        max: ":attribute is too long",
        not_past: ":attribute can't be in the past",
      },
      element: fieldError,
      validators: {
        not_past: { message: "", rule: (value: string, params: string[]) => value >= params[0] },
      },
    }),
  );
  const [form, setForm] = useState(EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(false);
  const set = (key: keyof NewHolidayInput, value: string) => setForm({ ...form, [key]: value });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(addHoliday(form));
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
      <TextField
        label="Holiday date"
        type="date"
        min={today}
        onBlur={() => validator.current.showMessageFor("date")}
        value={form.day}
        onChange={(event) => set("day", event.target.value)}
        hint={validator.current.message("date", form.day, `required|not_past:${today}`)}
      />
      <TextField
        label="Holiday name"
        autoComplete="off"
        onBlur={() => validator.current.showMessageFor("name")}
        value={form.name}
        onChange={(event) => set("name", event.target.value)}
        hint={validator.current.message("name", form.name.trim(), `required|min:2|max:${HOLIDAY_NAME_LIMIT}`)}
      />
      <Button type="submit" disabled={isLoading}>
        {isLoading ? "Please wait…" : "Add holiday"}
      </Button>
    </form>
  );
}
