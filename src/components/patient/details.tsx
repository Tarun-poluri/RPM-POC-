"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { SelectField, TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import { useValidator } from "@/hooks/use-validator";
import { saveDetails } from "@/store/actions/patient-action";
import { forError, forSuccess } from "@/utils/common-service";
import { GENDER_OPTIONS, PATIENT_PATH, REMINDER_OPTIONS } from "@/utils/constant";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import { toE164 } from "@/utils/phone";
import PhoneField from "@/components/ui/phone-field";
import { AGE, LIMITS, yearsAgo } from "@/utils/form-rules";
import type { DetailsProps } from "@/types/components/patient-type";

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
  const { message, isValid } = useValidator();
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
    phone: toE164(profile.family?.phone ?? ""),
  }));
  const hasFamily = Object.values(family).some((value) => value.trim());
  const inSetup = !profile.setupCompleted;

  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });
  const setRelative = (key: keyof typeof family) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setFamily({ ...family, [key]: event.target.value });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid()) {
      return;
    }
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
              value={form.name}
              onChange={(event) => set("name")(event.target.value)}
              hint={message("Full name", form.name, `required|person_name|max:${LIMITS.NAME}`)}
            />
            <div className="grid gap-3.5 sm:grid-cols-2">
              <TextField
                label="Date of birth"
                type="date"
                min={yearsAgo(AGE.MAX)}
                max={yearsAgo(AGE.MIN)}
                value={form.dateOfBirth}
                onChange={(event) => set("dateOfBirth")(event.target.value)}
                hint={message("Date of birth", form.dateOfBirth, "required|birth_date")}
              />
              <SelectField
                label="Gender"
                options={[CHOOSE, ...GENDER_OPTIONS.map((option) => option.label)]}
                value={labelOf(GENDER_OPTIONS, form.gender)}
                onChange={(event) => set("gender")(valueOf(GENDER_OPTIONS, event.target.value))}
                hint={message("Gender", form.gender, "required")}
              />
            </div>
            <TextField
              label="City or town"
              value={form.city}
              onChange={(event) => set("city")(event.target.value)}
              hint={message("City or town", form.city, `required|person_name|max:${LIMITS.CITY}`)}
            />
            <TextField
              label="Phone (WhatsApp)"
              value={profile.phone}
              readOnly
              hint="To change it, you'll need a new login code."
            />
            <SelectField
              label="Daily reminder time"
              options={REMINDER_OPTIONS.map((option) => option.label)}
              value={labelOf(REMINDER_OPTIONS, form.reminderTime)}
              onChange={(event) => set("reminderTime")(valueOf(REMINDER_OPTIONS, event.target.value))}
            />
          </Card>
          <Card className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-bold">
                Family member who helps you <span className="font-normal text-muted">(optional)</span>
              </h2>
              <p className="mt-1 text-sm text-muted">Your nurse can call them if they can&apos;t reach you.</p>
            </div>
            <TextField
              label="Name"
              value={family.name}
              onChange={setRelative("name")}
              hint={message("Name", family.name, `${familyRule}person_name|max:${LIMITS.NAME}`)}
            />
            <div className="grid gap-3.5 sm:grid-cols-2">
              <TextField
                label="Relationship"
                value={family.relationship}
                onChange={setRelative("relationship")}
                hint={message("Relationship", family.relationship, `${familyRule}person_name|max:${LIMITS.RELATIONSHIP}`)}
              />
              <PhoneField
                label="Phone"
                value={family.phone}
                onChange={(phone) => setFamily({ ...family, phone })}
                hint={message("Phone", family.phone, `${familyRule}mobile`)}
              />
            </div>
          </Card>
        </div>
        <Notice tone="info">
          <b>{profile.code}</b> is your patient code. Messages about you use this code, not your name.
        </Notice>
        <Button type="submit" size="lg" className="lg:w-auto! lg:min-w-[260px] lg:self-end" disabled={isLoading}>
          {inSetup ? "Continue" : "Save"}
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
