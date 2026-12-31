"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button, ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import { TextField } from "@/components/ui/form-field";
import OptionCard from "@/components/ui/option-card";
import { addMedicine, saveHealth } from "@/store/actions/patient-action";
import { NO_DATA, PATIENT_PATH, LIMITS } from "@/utils/constant";
import { forError, forSuccess } from "@/utils/common-service";
import FieldGroup from "./ui/field-group";
import PatientPage from "./ui/patient-page";
import StepProgress from "./ui/step-progress";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfile } from "@/store/reducers/patient-reducer";
import { newest } from "@/utils/newest";
import type { HealthProps } from "@/types/components/patient-type";

export default function Health({ initialData }: HealthProps) {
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
      },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
    }),
  );
  // Adding a medicine is checked on its own, so it never blocks saving the answers.
  const medicineValidator = useRef(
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
  /** Forgets the fields and hides their messages. */
  const resetMedicine = () => {
    medicineValidator.current.purgeFields();
    medicineValidator.current.hideMessages();
    medicineValidator.current.visibleFields = [];
  };
  const [isLoading, setIsLoading] = useState(false);
  const [breathlessness, setBreathlessness] = useState(profile.health?.breathlessness ?? -1);
  const [conditions, setConditions] = useState(profile.health?.conditions ?? []);
  const [oxygen, setOxygen] = useState(profile.health?.oxygen ?? "");
  const [smoking, setSmoking] = useState(profile.health?.smoking ?? "");
  const [medicine, setMedicine] = useState({ name: "", schedule: "" });
  const inSetup = !profile.setupCompleted;
  const { options } = profile;
  /** Choices such as "None of these" stand alone. */
  const exclusive = options.conditions.filter((option) => option.isExclusive).map((option) => option.value);

  const toggle = (condition: string) => {
    if (conditions.includes(condition)) {
      return setConditions(conditions.filter((item) => item !== condition));
    }
    // "None of these" cannot be combined with a condition.
    const others = conditions.filter((item) => !exclusive.includes(item));
    setConditions(exclusive.includes(condition) ? [condition] : [...others, condition]);
  };

  const add = async () => {
    if (medicineValidator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(addMedicine(medicine.name, medicine.schedule));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        setMedicine({ name: "", schedule: "" });
        resetMedicine();
      } catch (error) {
        forError((error as Error).message);
      } finally {
        setIsLoading(false);
      }
    } else {
      medicineValidator.current.showMessages();
      forceUpdate((prev) => prev + 1);
    }
  };

  /** Enter in a medicine field adds the medicine, rather than saving the whole page without it. */
  const addOnEnter = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (!isLoading) {
        add();
      }
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(saveHealth({ breathlessness, conditions, oxygen, smoking }));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        router.push(inSetup ? PATIENT_PATH.WATCH : PATIENT_PATH.PROFILE);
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
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-5">
            <Card>
              <FieldGroup legend="On a normal day, when do you get breathless?">
                {options.breathlessness.map((option) => (
                  <OptionCard
                    key={option.value}
                    type="radio"
                    compact
                    name="breathless"
                    label={option.label}
                    checked={breathlessness === Number(option.value)}
                    onChange={() => setBreathlessness(Number(option.value))}
                  />
                ))}
                {validator.current.message("breathlessness", breathlessness < 0 ? "" : breathlessness, "required")}
              </FieldGroup>
            </Card>
            <Card>
              <FieldGroup legend="Other conditions (choose all that apply)" itemsClassName="flex flex-wrap gap-2">
                {options.conditions.map((condition) => (
                  <OptionCard
                    key={condition.value}
                    type="checkbox"
                    compact
                    label={condition.label}
                    checked={conditions.includes(condition.value)}
                    onChange={() => toggle(condition.value)}
                  />
                ))}
                {validator.current.message("other conditions", conditions.join(), "required")}
              </FieldGroup>
            </Card>
          </div>
          <div className="flex flex-col gap-5">
            <Card className="flex flex-col gap-[18px]">
              <FieldGroup legend="Oxygen at home?" itemsClassName="grid gap-2 sm:grid-cols-3">
                {radios("oxygen", options.oxygen, oxygen, setOxygen)}
                {validator.current.message("oxygen at home", oxygen, "required")}
              </FieldGroup>
              <FieldGroup legend="Smoking" itemsClassName="grid gap-2 sm:grid-cols-3">
                {radios("smoking", options.smoking, smoking, setSmoking)}
                {validator.current.message("smoking", smoking, "required")}
              </FieldGroup>
            </Card>
            <Card title="Medicines you take" className="flex flex-col gap-3">
              {!profile.medicines.length && <p className="text-muted">{NO_DATA}</p>}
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
                  onBlur={() => medicineValidator.current.showMessageFor("medicine")}
                  value={medicine.name}
                  onKeyDown={addOnEnter}
                  onChange={(event) => setMedicine({ ...medicine, name: event.target.value })}
                  hint={medicineValidator.current.message("medicine", medicine.name.trim(), `required|max:${LIMITS.MEDICINE}`)}
                />
                <TextField
                  label="How often"
                  onBlur={() => medicineValidator.current.showMessageFor("how often")}
                  value={medicine.schedule}
                  onKeyDown={addOnEnter}
                  onChange={(event) => setMedicine({ ...medicine, schedule: event.target.value })}
                  hint={medicineValidator.current.message("how often", medicine.schedule.trim(), `required|max:${LIMITS.MEDICINE}`)}
                />
              </div>
              <TextButton onClick={add} disabled={isLoading}>
                {isLoading ? "Please wait…" : "+ Add a medicine"}
              </TextButton>
            </Card>
          </div>
        </div>
        <Button type="submit" size="lg" className="lg:w-auto! lg:min-w-[260px] lg:self-end" disabled={isLoading}>
          {isLoading ? "Please wait…" : inSetup ? "Continue" : "Save"}
        </Button>
      </form>
      <ButtonLink href={inSetup ? PATIENT_PATH.DETAILS : PATIENT_PATH.PROFILE} variant="ghost" className="lg:w-auto! lg:self-end">
        Back
      </ButtonLink>
    </PatientPage>
  );
}
