"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { SelectField, TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import { saveDetails } from "@/store/actions/patient-action";
import { forError, forSuccess } from "@/utils/common-service";
import { PATIENT_PATH, AGE, LIMITS } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import type { DetailsProps } from "@/types/components/patient-type";

/** YYYY-MM-DD of the day `years` years before today, in India. */
const yearsAgo = (years: number) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
};
const EARLIEST_BIRTH = yearsAgo(AGE.MAX);
const LATEST_BIRTH = yearsAgo(AGE.MIN);
const CHOOSE = "Choose one";
const labelOf = (options: { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label ?? CHOOSE;
const valueOf = (options: { value: string; label: string }[], label: string) =>
  options.find((option) => option.label === label)?.value ?? "";

export default function Details({ initialData }: DetailsProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.profile);
  const profile = newest(stored, initialData);
  useEffect(() => {
    dispatch(setProfile(profile));
  }, [dispatch, profile]);
  const router = useRouter();
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: {
        required: ":attribute is required",
        max: ":attribute is too long",
        person_name: ":attribute must be at least 2 letters, with no numbers",
        email: ":attribute must be a valid email address",
        birth_date: `:attribute must be a real date, for an age of ${AGE.MIN} to ${AGE.MAX}`,
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
      validators: {
        person_name: { message: "", rule: (value: string) => /^\p{L}[\p{L}\p{M} .'-]+$/u.test(value.trim()) },
        birth_date: { message: "", rule: (value: string) => value >= EARLIEST_BIRTH && value <= LATEST_BIRTH },
      },
    }),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({
    name: profile.name,
    dateOfBirth: profile.dateOfBirth,
    gender: profile.gender,
    city: profile.city,
    reminderTime: profile.reminderTime,
  });
  const [family, setFamily] = useState(() => ({
    name: profile.family?.name ?? "",
    relationship: profile.family?.relationship ?? "",
    email: profile.family?.email ?? "",
  }));
  const hasFamily = Object.values(family).some((value) => value.trim());
  const inSetup = !profile.setupCompleted;

  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });
  const setRelative = (key: keyof typeof family) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setFamily({ ...family, [key]: event.target.value });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(saveDetails({ ...form, family: hasFamily ? family : null }));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        router.push(inSetup ? PATIENT_PATH.HEALTH : PATIENT_PATH.PROFILE);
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
  // The family member is optional, but once started all three fields are needed.
  const familyRule = hasFamily ? "required|" : "";

  return (
    <PatientPage>
      {inSetup && <StepProgress step={2} total={4} label="Your details" />}
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">Check your details</h1>
        <p className="mt-2 text-[17px] text-muted">Change anything that&apos;s wrong.</p>
      </div>
      <form className="flex flex-col gap-[18px]" onSubmit={save} noValidate>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card className="flex flex-col gap-[18px]">
            <TextField
              label="Full name"
              onBlur={() => validator.current.showMessageFor("full name")}
              value={form.name}
              onChange={(event) => set("name")(event.target.value)}
              hint={validator.current.message("full name", form.name, `required|person_name|max:${LIMITS.NAME}`)}
            />
            <div className="grid gap-3.5 sm:grid-cols-2">
              <TextField
                label="Date of birth"
                onBlur={() => validator.current.showMessageFor("date of birth")}
                type="date"
                min={EARLIEST_BIRTH}
                max={LATEST_BIRTH}
                value={form.dateOfBirth}
                onChange={(event) => set("dateOfBirth")(event.target.value)}
                hint={validator.current.message("date of birth", form.dateOfBirth, "required|birth_date")}
              />
              <SelectField
                label="Gender"
                onBlur={() => validator.current.showMessageFor("gender")}
                options={[CHOOSE, ...profile.options.genders.map((option) => option.label)]}
                value={labelOf(profile.options.genders, form.gender)}
                onChange={(event) => set("gender")(valueOf(profile.options.genders, event.target.value))}
                hint={validator.current.message("gender", form.gender, "required")}
              />
            </div>
            <TextField
              label="City or town"
              onBlur={() => validator.current.showMessageFor("city or town")}
              value={form.city}
              onChange={(event) => set("city")(event.target.value)}
              hint={validator.current.message("city or town", form.city, `required|person_name|max:${LIMITS.CITY}`)}
            />
            <TextField label="Email" value={profile.email} readOnly hint="You sign in with this email." />
            <SelectField
              label="Daily reminder time"
              options={profile.options.reminderTimes.map((option) => option.label)}
              value={labelOf(profile.options.reminderTimes, form.reminderTime)}
              onChange={(event) => set("reminderTime")(valueOf(profile.options.reminderTimes, event.target.value))}
            />
          </Card>
          <Card className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-bold">
                Family member who helps you <span className="font-normal text-muted">(optional)</span>
              </h2>
              <p className="mt-1 text-sm text-muted">Your nurse can email them if they can&apos;t reach you.</p>
            </div>
            <TextField
              label="Name"
              onBlur={() => validator.current.showMessageFor("name")}
              value={family.name}
              onChange={setRelative("name")}
              hint={validator.current.message("name", family.name, `${familyRule}person_name|max:${LIMITS.NAME}`)}
            />
            <div className="grid gap-3.5 sm:grid-cols-2">
              <TextField
                label="Relationship"
                onBlur={() => validator.current.showMessageFor("relationship")}
                value={family.relationship}
                onChange={setRelative("relationship")}
                hint={validator.current.message("relationship", family.relationship, `${familyRule}person_name|max:${LIMITS.RELATIONSHIP}`)}
              />
              <TextField
                label="Their email"
                onBlur={() => validator.current.showMessageFor("family email")}
                type="email"
                value={family.email}
                onChange={setRelative("email")}
                hint={validator.current.message(
                  "family email",
                  family.email,
                  `${familyRule}email|max:${LIMITS.EMAIL}`,
                )}
              />
            </div>
          </Card>
        </div>
        <Notice tone="info">
          <b>{profile.code}</b> is your patient code. Messages about you use this code, not your name.
        </Notice>
        <Button type="submit" size="lg" className="lg:w-auto! lg:min-w-[260px] lg:self-end" disabled={isLoading}>
          {isLoading ? "Please wait…" : inSetup ? "Continue" : "Save"}
        </Button>
      </form>
      {!inSetup && (
        <ButtonLink href={PATIENT_PATH.PROFILE} variant="ghost" className="lg:w-auto! lg:self-end">
          Back to profile
        </ButtonLink>
      )}
    </PatientPage>
  );
}
