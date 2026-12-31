"use client";

import { isValidPhoneNumber } from "libphonenumber-js";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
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
import {
  MOBILE_PATTERN,
  NEW_PATIENT_CODE_PATTERN,
  REMINDER_OPTIONS,
  patientSetupPath,
  AGE,
} from "@/utils/constant";

const DEFAULT_REMINDER = "09:00";

/** YYYY-MM-DD of the day `years` years before today, in India. */
const yearsAgo = (years: number) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
};
const EARLIEST_BIRTH = yearsAgo(AGE.MAX);
const LATEST_BIRTH = yearsAgo(AGE.MIN);

export default function AddPatient({ options, basePath }: AddPatientProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        accepted: ":attribute is required",
        max: ":attribute is too long",
        person_name: ":attribute must be at least 2 letters, with no numbers",
        mobile: ":attribute must be a valid number for the chosen country",
        birth_date: `:attribute must be a real date, for an age of ${AGE.MIN} to ${AGE.MAX}`,
        patient_code: ":attribute must be P- followed by 4 to 6 digits",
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
        birth_date: { message: "", rule: (value: string) => value >= EARLIEST_BIRTH && value <= LATEST_BIRTH },
        patient_code: { message: "", rule: (value: string) => NEW_PATIENT_CODE_PATTERN.test(value.trim()) },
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
    patientCode: "",
  });
  const set = <Key extends keyof NewPatientInput>(key: Key, value: NewPatientInput[Key]) =>
    setForm({ ...form, [key]: value });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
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
    } else {
      validator.current.showMessages();
      forceUpdate((prev) => prev + 1);
    }
  };

  return (
    <>
      <PageHeader title="Add a patient" subtitle="At the clinic, with the patient · about 40 minutes" />
      <Card title="Patient details" className="w-full max-w-[640px]">
        <form className="mt-3.5 flex flex-col gap-3.5" onSubmit={save} noValidate>
          <TextField
            label="Full name"
            onBlur={() => validator.current.showMessageFor("full name")}
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            hint={validator.current.message("full name", form.name, "required|person_name|max:100")}
          />
          <PhoneField
            label="Mobile number"
            onBlur={() => validator.current.showMessageFor("mobile number")}
            value={form.mobile}
            onChange={(mobile) => set("mobile", mobile)}
            hint={validator.current.message("mobile number", form.mobile, "required|mobile")}
          />
          <TextField
            label="Patient code (optional)"
            onBlur={() => validator.current.showMessageFor("patient code")}
            value={form.patientCode}
            onChange={(event) => set("patientCode", event.target.value)}
            hint={
              <>
                Leave blank to have one assigned.
                {validator.current.message("patient code", form.patientCode, "patient_code")}
              </>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Date of birth"
              onBlur={() => validator.current.showMessageFor("date of birth")}
              type="date"
              min={EARLIEST_BIRTH}
              max={LATEST_BIRTH}
              value={form.dateOfBirth}
              onChange={(event) => set("dateOfBirth", event.target.value)}
              hint={validator.current.message("date of birth", form.dateOfBirth, "required|birth_date")}
            />
            <SelectField
              label="Reminder time"
              onBlur={() => validator.current.showMessageFor("reminder time")}
              options={REMINDER_OPTIONS.map((option) => option.label)}
              value={REMINDER_OPTIONS.find((option) => option.value === form.reminderTime)?.label}
              onChange={(event) =>
                set("reminderTime", REMINDER_OPTIONS.find((option) => option.label === event.target.value)!.value)
              }
              hint={validator.current.message("reminder time", form.reminderTime, "required")}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Care team" value={options.careTeam} readOnly />
            <SelectField
              label="Doctor"
              onBlur={() => validator.current.showMessageFor("doctor")}
              options={["Choose one", ...options.doctors.map((doctor) => doctor.name)]}
              value={options.doctors.find((doctor) => doctor.id === form.doctorId)?.name ?? "Choose one"}
              onChange={(event) =>
                set("doctorId", options.doctors.find((doctor) => doctor.name === event.target.value)?.id ?? "")
              }
              hint={validator.current.message("doctor", form.doctorId, "required")}
            />
          </div>
          <TextField
            label="Watch on loan (optional)"
            onBlur={() => validator.current.showMessageFor("watch on loan")}
            value={form.watchLoan}
            onChange={(event) => set("watchLoan", event.target.value)}
            hint={validator.current.message("watch on loan", form.watchLoan, "max:100")}
          />
          <div>
            <ChoiceRow
              type="checkbox"
              label="I've checked that the patient's phone runs Garmin Connect"
              checked={form.hasGarminPhone}
              onChange={(event) => set("hasGarminPhone", event.target.checked)}
            />
            {validator.current.message("garmin connect check", form.hasGarminPhone, "accepted")}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Please wait…" : "Add patient"}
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
