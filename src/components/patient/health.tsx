"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ErrorNotice from "@/components/ui/error-notice";
import { Button, ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import OptionCard from "@/components/ui/option-card";
import { useValidator } from "@/hooks/use-validator";
import { addMedicine, saveHealth } from "@/store/actions/patient-action";
import {
  BREATHLESSNESS_OPTIONS,
  CONDITION_OPTIONS,
  OXYGEN_OPTIONS,
  PATIENT_PATH,
  SMOKING_OPTIONS,
} from "@/utils/constant";
import { forSuccess } from "@/utils/common-service";
import FieldGroup from "./ui/field-group";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import { LIMITS } from "@/utils/form-rules";
import type { HealthProps } from "@/types/components/patient-type";

const NONE = CONDITION_OPTIONS[CONDITION_OPTIONS.length - 1];

export default function Health({ initialData }: HealthProps) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.patient.profile);
  const profile = newest(stored, initialData);
  useEffect(() => {
    dispatch(setProfile(profile));
  }, [dispatch, profile]);
  const router = useRouter();
  const { message, isValid } = useValidator();
  // Adding a medicine is checked on its own, so it never blocks saving the answers.
  const medicineForm = useValidator();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [breathlessness, setBreathlessness] = useState(profile.health?.breathlessness ?? -1);
  const [conditions, setConditions] = useState(profile.health?.conditions ?? []);
  const [oxygen, setOxygen] = useState(profile.health?.oxygen ?? "");
  const [smoking, setSmoking] = useState(profile.health?.smoking ?? "");
  const [medicine, setMedicine] = useState({ name: "", schedule: "" });
  const inSetup = !profile.setupCompleted;

  const toggle = (condition: string) => {
    if (conditions.includes(condition)) return setConditions(conditions.filter((item) => item !== condition));
    // "None of these" cannot be combined with a condition.
    setConditions(condition === NONE ? [NONE] : [...conditions.filter((item) => item !== NONE), condition]);
  };

  const add = async () => {
    if (!medicineForm.isValid()) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await dispatch(addMedicine(medicine.name, medicine.schedule));
      if (!res.success) return setErrorMessage(res.message);
      forSuccess(res.message);
      setMedicine({ name: "", schedule: "" });
      medicineForm.reset();
    } catch (error) {
      setErrorMessage((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid()) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await dispatch(saveHealth({ breathlessness, conditions, oxygen, smoking }));
      if (!res.success) return setErrorMessage(res.message);
      forSuccess(res.message);
      router.push(inSetup ? PATIENT_PATH.WATCH : PATIENT_PATH.PROFILE);
    } catch (error) {
      setErrorMessage((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const radios = (
    name: string,
    options: { value: string; label: string }[],
    selected: string,
    select: (value: string) => void,
  ) =>
    options.map((option) => (
      <OptionCard
        key={option.value}
        type="radio"
        compact
        name={name}
        label={option.label}
        checked={option.value === selected}
        onChange={() => select(option.value)}
      />
    ));

  return (
    <PatientPage footnote="Questions to be signed off by a clinician">
      {inSetup && <StepProgress step={3} total={4} label="Your health" />}
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">Your health</h1>
        <p className="mt-2 text-[17px] leading-[1.45] text-muted">
          This helps your care team understand your readings. Your nurse can help you.
        </p>
      </div>
      <form className="flex flex-col gap-[18px]" onSubmit={save} noValidate>
        <Card>
          <FieldGroup legend="On a normal day, when do you get breathless?">
            {BREATHLESSNESS_OPTIONS.map((label, index) => (
              <OptionCard
                key={label}
                type="radio"
                compact
                name="breathless"
                label={label}
                checked={breathlessness === index}
                onChange={() => setBreathlessness(index)}
              />
            ))}
            {message("breathlessness", breathlessness < 0 ? "" : breathlessness, "required", "Choose one.")}
          </FieldGroup>
        </Card>
        <Card>
          <FieldGroup legend="Other conditions (choose all that apply)" itemsClassName="flex flex-wrap gap-2">
            {CONDITION_OPTIONS.map((condition) => (
              <OptionCard
                key={condition}
                type="checkbox"
                compact
                label={condition}
                checked={conditions.includes(condition)}
                onChange={() => toggle(condition)}
              />
            ))}
            {message("other conditions", conditions.join(), "required", "Choose at least one, or None of these.")}
          </FieldGroup>
        </Card>
        <Card className="flex flex-col gap-[18px]">
          <FieldGroup legend="Oxygen at home?" itemsClassName="grid gap-2 sm:grid-cols-3">
            {radios("oxygen", OXYGEN_OPTIONS, oxygen, setOxygen)}
            {message("oxygen", oxygen, "required", "Choose one.")}
          </FieldGroup>
          <FieldGroup legend="Smoking" itemsClassName="grid gap-2 sm:grid-cols-3">
            {radios("smoking", SMOKING_OPTIONS, smoking, setSmoking)}
            {message("smoking", smoking, "required", "Choose one.")}
          </FieldGroup>
        </Card>
        <Card title="Medicines you take" className="flex flex-col gap-3">
          <ul className="divide-y divide-line-soft">
            {profile.medicines.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 py-3">
                <b className="font-semibold">{item.name}</b>
                <span className="text-muted">{item.schedule}</span>
              </li>
            ))}
          </ul>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextField
              label="Medicine"
              value={medicine.name}
              onChange={(event) => setMedicine({ ...medicine, name: event.target.value })}
              hint={medicineForm.message("medicine", medicine.name, `required|not_blank|max:${LIMITS.MEDICINE}`)}
            />
            <TextField
              label="How often"
              value={medicine.schedule}
              onChange={(event) => setMedicine({ ...medicine, schedule: event.target.value })}
              hint={medicineForm.message("how often", medicine.schedule, `required|not_blank|max:${LIMITS.MEDICINE}`)}
            />
          </div>
          <TextButton onClick={add} disabled={isLoading}>
            + Add a medicine
          </TextButton>
        </Card>
        <ErrorNotice message={errorMessage} />
        <Button type="submit" size="lg" disabled={isLoading}>
          {inSetup ? "Continue" : "Save"}
        </Button>
      </form>
      <ButtonLink href={inSetup ? PATIENT_PATH.DETAILS : PATIENT_PATH.PROFILE} variant="ghost">
        Back
      </ButtonLink>
    </PatientPage>
  );
}
