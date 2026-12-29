"use client";

import { useState } from "react";
import { ButtonLink, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import ChoiceRow from "@/components/ui/choice-row";
import { InlineInput } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import OptionCard from "@/components/ui/option-card";
import { PATIENT_PATH } from "@/utils/constant";
import FieldGroup from "./ui/field-group";
import PatientPage from "./ui/patient-page";
import WatchCard from "./ui/watch-card";

const BREATHING = [
  { value: "same", label: "Same as usual" },
  { value: "worse", label: "Worse than usual" },
  { value: "much", label: "Much worse" },
];
const YES_NO_QUESTIONS = [
  { name: "phlegm", question: "Has your phlegm changed colour or amount?" },
  { name: "inhaler", question: "Are you using your rescue inhaler more than usual?" },
  { name: "fever", question: "Do you have a fever?" },
];

export default function CheckIn() {
  const [breathing, setBreathing] = useState("same");
  const isMuchWorse = breathing === "much";

  return (
    <PatientPage
      title="Today's check-in"
      subtitle="Thursday 17 December · 4 questions"
      footnote="Sample answers · wording to be signed off by a clinician"
    >
      <WatchCard />
      <Card>
        <form className="flex flex-col gap-[26px]">
          <FieldGroup legend="1. How is your breathing compared with usual?">
            {BREATHING.map((option) => (
              <OptionCard
                key={option.value}
                type="radio"
                name="breathing"
                value={option.value}
                label={option.label}
                danger={option.value === "much"}
                checked={breathing === option.value}
                onChange={() => setBreathing(option.value)}
              />
            ))}
            {isMuchWorse && (
              <Notice tone="danger" role="status">
                <b>This is a warning sign. When you send, we&apos;ll show you who to call now.</b>
              </Notice>
            )}
          </FieldGroup>
          {YES_NO_QUESTIONS.map((item, index) => (
            <FieldGroup key={item.name} legend={`${index + 2}. ${item.question}`}>
              <div className="grid grid-cols-2 gap-2.5">
                <OptionCard type="radio" name={item.name} label="No" defaultChecked />
                <OptionCard type="radio" name={item.name} label="Yes" />
              </div>
            </FieldGroup>
          ))}
          <div className="flex flex-col items-start gap-3.5 border-t border-line-soft pt-5">
            <label className="flex w-full flex-wrap items-center justify-between gap-3 font-semibold">
              <span>
                SpO2 from your own oximeter <span className="font-normal text-muted">(optional)</span>
              </span>
              <span className="flex items-center gap-2 text-lg">
                <InlineInput inputMode="numeric" defaultValue="95" className="w-[90px]! text-center" />%
              </span>
            </label>
            <ChoiceRow type="checkbox" label="A family member filled this in" />
            <TextButton>Add a note (optional)</TextButton>
          </div>
          <ButtonLink href={isMuchWorse ? PATIENT_PATH.CALL_NOW : PATIENT_PATH.SAVED} size="lg">
            Send check-in
          </ButtonLink>
        </form>
      </Card>
    </PatientPage>
  );
}
