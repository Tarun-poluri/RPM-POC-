"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import ChoiceRow from "@/components/ui/choice-row";
import { InlineInput, TextAreaField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import OptionCard from "@/components/ui/option-card";
import { sendCheckin } from "@/store/actions/patient-action";
import { useAppDispatch } from "@/store/hooks";
import type { CheckinInput } from "@/types/patient-type";
import { forError, forSuccess } from "@/utils/common-service";
import { BREATHING_OPTIONS, PATIENT_PATH, LIMITS, SPO2 } from "@/utils/constant";
import { formatDay } from "@/utils/format";
import { THRESHOLDS } from "@/utils/thresholds";
import FieldGroup from "./ui/field-group";
import PatientPage from "./ui/patient-page";
import WatchCard from "./ui/watch-card";
import type { Answers, CheckInProps } from "@/types/components/patient-type";

const YES_NO_QUESTIONS = [
  { name: "phlegmChanged", label: "Phlegm change", question: "Has your phlegm changed colour or amount?" },
  { name: "inhalerMore", label: "Rescue inhaler use", question: "Are you using your rescue inhaler more than usual?" },
  { name: "fever", label: "Fever", question: "Do you have a fever?" },
] as const;

const SPO2_MESSAGE = `SpO2 must be a number from ${SPO2.MIN} to ${SPO2.MAX}`;

export default function CheckIn({ initialData }: CheckInProps) {
  const router = useRouter();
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
    }),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [breathing, setBreathing] = useState<CheckinInput["breathing"] | "">("");
  const [answers, setAnswers] = useState<Answers>({});
  const [spo2, setSpo2] = useState("");
  const [byFamily, setByFamily] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const isRedFlag = THRESHOLDS.redFlags.breathing.some((value) => value === breathing);
  const isCriticalSpo2 = Number(spo2) >= SPO2.MIN && Number(spo2) < initialData.criticalSpo2;
  const warning = <b>This is a warning sign. When you send, we&apos;ll show you who to call now.</b>;
  const today = formatDay(new Date(initialData.fetchedAt).toISOString());

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      // The validator has checked that every question is answered.
      const input = {
        ...(answers as Required<Answers>),
        breathing: breathing as CheckinInput["breathing"],
        spo2: spo2 ? Number(spo2) : null,
        byFamily,
        note: note ?? "",
      };
      setIsLoading(true);
      try {
        const res = await dispatch(sendCheckin(input));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
        router.push(res.data?.urgent ? PATIENT_PATH.CALL_NOW : PATIENT_PATH.SAVED);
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
    <PatientPage
      title="Today's check-in"
      subtitle={`${today} · 4 questions`}
      footnote="Wording to be signed off by a clinician"
    >
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="lg:order-2">
          <WatchCard watch={initialData.watch} fetchedAt={initialData.fetchedAt} />
        </div>
        <Card className="lg:col-span-2">
          <form className="flex flex-col gap-[26px]" onSubmit={send} noValidate>
            <FieldGroup legend="1. How is your breathing compared with usual?">
              {BREATHING_OPTIONS.map((option) => (
                <OptionCard
                  key={option.value}
                  type="radio"
                  name="breathing"
                  label={option.label}
                  danger={option.value === "much_worse"}
                  checked={breathing === option.value}
                  onChange={() => setBreathing(option.value)}
                />
              ))}
              {validator.current.message("breathing answer", breathing, "required")}
              {isRedFlag && (
                <Notice tone="danger" role="status">
                  {warning}
                </Notice>
              )}
            </FieldGroup>
            {YES_NO_QUESTIONS.map((item, index) => (
              <FieldGroup key={item.name} legend={`${index + 2}. ${item.question}`}>
                <div className="grid grid-cols-2 gap-2.5">
                  {[false, true].map((value) => (
                    <OptionCard
                      key={String(value)}
                      type="radio"
                      name={item.name}
                      label={value ? "Yes" : "No"}
                      checked={answers[item.name] === value}
                      onChange={() => setAnswers({ ...answers, [item.name]: value })}
                    />
                  ))}
                </div>
                {validator.current.message(item.label.toLowerCase(), answers[item.name]?.toString() ?? "", "required")}
              </FieldGroup>
            ))}
            <div className="flex flex-col items-start gap-3.5 border-t border-line-soft pt-5">
              <label className="flex w-full flex-wrap items-center justify-between gap-3 font-semibold">
                <span>
                  SpO2 from your own oximeter <span className="font-normal text-muted">(optional)</span>
                </span>
                <span className="flex items-center gap-2 text-lg">
                  <InlineInput
                    inputMode="numeric"
                    maxLength={3}
                    value={spo2}
                    onChange={(event) => setSpo2(event.target.value.replace(/\D/g, ""))}
                    className="w-[90px]! text-center"
                  />
                  %
                </span>
              </label>
              {validator.current.message("spo2", spo2, `numeric|min:${SPO2.MIN},num|max:${SPO2.MAX},num`, {
                messages: {
                  numeric: SPO2_MESSAGE,
                  min: SPO2_MESSAGE,
                  max: SPO2_MESSAGE,
                },
              })}
              {isCriticalSpo2 && (
                <Notice tone="danger" role="status">
                  {warning}
                </Notice>
              )}
              <ChoiceRow
                type="checkbox"
                label="A family member filled this in"
                checked={byFamily}
                onChange={(event) => setByFamily(event.target.checked)}
              />
              {note === null ? (
                <TextButton onClick={() => setNote("")}>Add a note (optional)</TextButton>
              ) : (
                <div className="w-full">
                  <TextAreaField
                    label="Note"
                    onBlur={() => validator.current.showMessageFor("note")}
                    maxLength={LIMITS.NOTE}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    hint={validator.current.message("note", note, `max:${LIMITS.NOTE}`)}
                  />
                </div>
              )}
            </div>
            <Button type="submit" size="lg" className="lg:w-auto! lg:min-w-[260px] lg:self-end" disabled={isLoading}>
              {isLoading ? "Please wait…" : "Send check-in"}
            </Button>
          </form>
        </Card>
      </div>
    </PatientPage>
  );
}
