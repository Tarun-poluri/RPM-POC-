"use client";

// simple-react-validator is kept in a ref and asked for its messages while drawing. "use no memo" below
// and the forced redraw keep them current.
/* eslint-disable react-hooks/refs */

import { isValidPhoneNumber } from "libphonenumber-js";
import { useRouter } from "next/navigation";
import { useReducer, useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import ChoiceRow from "@/components/ui/choice-row";
import { SelectField, TextField } from "@/components/ui/form-field";
import PageHeader from "@/components/ui/page-header";
import PhoneField from "@/components/ui/phone-field";
import { addPatient } from "@/store/actions/staff-patient-action";
import { useAppDispatch } from "@/store/hooks";
import type { AddPatientProps } from "@/types/components/staff-type";
import type { NewPatientInput } from "@/types/staff-patient-type";
import { forError, forSuccess } from "@/utils/common-service";
import { MOBILE_PATTERN, REMINDER_OPTIONS, patientSetupPath } from "@/utils/constant";

const DEFAULT_REMINDER = "09:00";

/** YYYY-MM-DD of the day `years` years before today, in India. */
const yearsAgo = (years: number) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
};
const EARLIEST_BIRTH = yearsAgo(110);
const LATEST_BIRTH = yearsAgo(18);

export default function AddPatient({ options, basePath }: AddPatientProps) {
  // The validator changes without React knowing, so this screen is not memoised.
  "use no memo";
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [, forceUpdate] = useReducer((count: number) => count + 1, 0);
  const validator = useRef(
    new SimpleReactValidator({
      element: (message) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {message}
        </span>
      ),
      validators: {
        person_name: {
          message: "",
          rule: (value) => /^\p{L}[\p{L}\p{M} .'-]+$/u.test(value.trim()),
        },
        mobile: {
          message: "",
          rule: (value) =>
            value.startsWith("+91") ? MOBILE_PATTERN.test(value.slice(3)) : isValidPhoneNumber(value),
        },
        birth_date: {
          message: "",
          rule: (value) => value >= EARLIEST_BIRTH && value <= LATEST_BIRTH,
        },
      },
    }),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState<NewPatientInput>({
    name: "",
    mobile: "",
    dateOfBirth: "",
    reminderTime: DEFAULT_REMINDER,
    // With one doctor there is nothing to choose.
    doctorId: options.doctors.length === 1 ? options.doctors[0].id : "",
    watchLoan: "",
    hasGarminPhone: false,
  });
  const set = <Key extends keyof NewPatientInput>(key: Key, value: NewPatientInput[Key]) =>
    setForm({ ...form, [key]: value });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validator.current.allValid()) {
      validator.current.showMessages();
      forceUpdate();
      return;
    }
    setIsLoading(true);
    try {
      const res = await dispatch(addPatient(form));
      if (!res.success || !res.data) {
        return;
      }
      forSuccess(res.message);
      router.push(patientSetupPath(basePath, res.data.id));
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <PageHeader title="Add a patient" subtitle="At the clinic, with the patient · about 40 minutes" />
      <Card title="Patient details" className="w-full max-w-[640px]">
        <form className="mt-3.5 flex flex-col gap-3.5" onSubmit={save} noValidate>
          <TextField
            label="Full name"
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            hint={validator.current.message("Full name", form.name, "required|person_name|max:100", {
              messages: {
                required: "Full name is required",
                person_name: "Full name must be at least 2 letters, with no numbers",
                max: "Full name is too long",
              },
            })}
          />
          <PhoneField
            label="Mobile number"
            value={form.mobile}
            onChange={(mobile) => set("mobile", mobile)}
            hint={validator.current.message("Mobile number", form.mobile, "required|mobile", {
              messages: {
                required: "Mobile number is required",
                mobile: "Mobile number must be a valid number for the chosen country",
              },
            })}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Date of birth"
              type="date"
              min={EARLIEST_BIRTH}
              max={LATEST_BIRTH}
              value={form.dateOfBirth}
              onChange={(event) => set("dateOfBirth", event.target.value)}
              hint={validator.current.message("Date of birth", form.dateOfBirth, "required|birth_date", {
                messages: {
                  required: "Date of birth is required",
                  birth_date: "Date of birth must be a real date, for an age of 18 to 110",
                },
              })}
            />
            <SelectField
              label="Reminder time"
              options={REMINDER_OPTIONS.map((option) => option.label)}
              value={REMINDER_OPTIONS.find((option) => option.value === form.reminderTime)?.label}
              onChange={(event) =>
                set("reminderTime", REMINDER_OPTIONS.find((option) => option.label === event.target.value)!.value)
              }
              hint={validator.current.message("Reminder time", form.reminderTime, "required", {
                messages: { required: "Reminder time is required" },
              })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Care team" value={options.careTeam} readOnly />
            <SelectField
              label="Doctor"
              options={["Choose one", ...options.doctors.map((doctor) => doctor.name)]}
              value={options.doctors.find((doctor) => doctor.id === form.doctorId)?.name ?? "Choose one"}
              onChange={(event) =>
                set("doctorId", options.doctors.find((doctor) => doctor.name === event.target.value)?.id ?? "")
              }
              hint={validator.current.message("Doctor", form.doctorId, "required", {
                messages: { required: "Doctor is required" },
              })}
            />
          </div>
          <TextField
            label="Watch on loan (optional)"
            value={form.watchLoan}
            onChange={(event) => set("watchLoan", event.target.value)}
            hint={validator.current.message("Watch on loan", form.watchLoan, "max:100", {
              messages: { max: "Watch on loan is too long" },
            })}
          />
          <div>
            <ChoiceRow
              type="checkbox"
              label="I've checked that the patient's phone runs Garmin Connect"
              checked={form.hasGarminPhone}
              onChange={(event) => set("hasGarminPhone", event.target.checked)}
            />
            {validator.current.message("Garmin Connect check", form.hasGarminPhone, "accepted", {
              messages: { accepted: "Garmin Connect check is required" },
            })}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" disabled={isLoading}>
              Add patient
            </Button>
            <ButtonLink href={basePath} variant="ghost">
              Cancel
            </ButtonLink>
          </div>
        </form>
      </Card>
    </>
  );
}
