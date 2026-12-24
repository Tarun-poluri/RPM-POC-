import { TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import OptionCard from "@/components/ui/option-card";
import { PATIENT_PATH } from "@/utils/constant";
import type { Patient } from "@/utils/mock-data/patient";
import FieldGroup from "./ui/field-group";
import PatientPage from "./ui/patient-page";
import StepActions from "./ui/step-actions";
import StepProgress from "./ui/step-progress";

const BREATHLESSNESS = [
  "Only with hard exercise",
  "When hurrying or walking uphill",
  "I walk slower than people my age",
  "I stop after about 100 metres",
  "Too breathless to leave the house",
];
const CONDITIONS = ["Heart disease", "High blood pressure", "Diabetes", "Asthma", "None of these"];
const OXYGEN = ["No", "Some hours", "Most of the day"];
const SMOKING = ["Never", "Stopped", "Still smoke"];

interface HealthProps {
  medicines: Patient["medicines"];
}

export default function Health({ medicines }: HealthProps) {
  const radios = (name: string, options: string[], selected: string) =>
    options.map((option) => (
      <OptionCard
        key={option}
        type="radio"
        compact
        name={name}
        value={option}
        label={option}
        defaultChecked={option === selected}
      />
    ));

  return (
    <PatientPage footnote="Sample data · questions to be signed off by a clinician">
      <StepProgress step={3} total={4} label="Your health" />
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1]">Your health</h1>
        <p className="mt-2 text-[17px] leading-[1.45] text-muted">
          This helps your care team understand your readings. Your nurse can help you, and your
          doctor checks it.
        </p>
      </div>
      <Card>
        <FieldGroup legend="On a normal day, when do you get breathless?">
          {radios("breathless", BREATHLESSNESS, BREATHLESSNESS[2])}
        </FieldGroup>
      </Card>
      <Card>
        <FieldGroup
          legend="Other conditions (choose all that apply)"
          itemsClassName="flex flex-wrap gap-2"
        >
          {CONDITIONS.map((condition) => (
            <OptionCard
              key={condition}
              type="checkbox"
              compact
              label={condition}
              defaultChecked={condition === "High blood pressure"}
            />
          ))}
        </FieldGroup>
      </Card>
      <Card className="flex flex-col gap-[18px]">
        <FieldGroup legend="Oxygen at home?" itemsClassName="grid gap-2 sm:grid-cols-3">{radios("oxygen", OXYGEN, OXYGEN[0])}</FieldGroup>
        <FieldGroup legend="Smoking" itemsClassName="grid gap-2 sm:grid-cols-3">{radios("smoking", SMOKING, SMOKING[0])}</FieldGroup>
      </Card>
      <Card title="Medicines you take">
        <ul className="divide-y divide-line-soft">
          {medicines.map((medicine) => (
            <li key={medicine.name} className="flex justify-between gap-3 py-3">
              <b className="font-semibold">{medicine.name}</b>
              <span className="text-muted">{medicine.schedule}</span>
            </li>
          ))}
        </ul>
        <TextButton className="mt-1.5">+ Add a medicine</TextButton>
      </Card>
      <StepActions nextHref={PATIENT_PATH.WATCH} nextLabel="Continue" backHref={PATIENT_PATH.DETAILS} />
    </PatientPage>
  );
}
