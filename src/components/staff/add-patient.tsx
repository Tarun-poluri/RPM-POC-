import { Button } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import ChoiceRow from "@/components/ui/choice-row";
import { SelectField, TextField } from "@/components/ui/form-field";
import Notice from "@/components/ui/notice";
import PageHeader from "@/components/ui/page-header";
import StatusIcon from "@/components/ui/status-icon";

type ChecklistItem = { label: string; note?: string; done: boolean };

interface AddPatientProps {
  phoneChecklist: ChecklistItem[];
  nurseChecklist: ChecklistItem[];
}

const GROUP_HEADING = "mt-3.5 text-[13px] font-bold uppercase tracking-wide text-muted";

export default function AddPatient({ phoneChecklist, nurseChecklist }: AddPatientProps) {
  const items = [...phoneChecklist, ...nurseChecklist];
  const done = items.filter((item) => item.done).length;

  return (
    <>
      <PageHeader title="Add a patient" subtitle="At the clinic, with the patient · about 40 minutes" />
      <div className="flex flex-wrap items-start gap-[18px]">
        <Card title="1. Patient details" className="flex-[1_1_380px]">
          <form className="mt-3.5 flex flex-col gap-3.5">
            <TextField label="Full name" defaultValue="Anil Joshi" />
            <TextField label="Mobile (WhatsApp)" defaultValue="+91 98220 33445" />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Date of birth" defaultValue="02/08/1965" />
              <SelectField label="Reminder time" options={["9:00 am", "8:00 am", "7:00 pm"]} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField label="Care team" options={["Pulmonary A", "Pulmonary B"]} />
              <SelectField label="Doctor" options={["Dr Arjun Rao"]} />
            </div>
            <TextField label="Watch on loan" defaultValue="Garmin Venu Sq 2 · VSQ2-08814" />
            <Notice tone="success" role="status" icon={<StatusIcon status="success" size={20} />}>
              <b>P-0058 created.</b> Sign-in link sent on WhatsApp at 10:05.
            </Notice>
          </form>
        </Card>
        <Card
          title="2. Setup checklist"
          aside={<b className="text-[15px]">{done} of {items.length} done</b>}
          className="flex-[2_1_560px]"
        >
          <progress
            value={done}
            max={items.length}
            aria-label="Setup progress"
            className="mt-2.5 block h-2 w-full overflow-hidden rounded bg-line [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-accent"
          />
          <h3 className={GROUP_HEADING}>On the patient&apos;s phone · updates by itself</h3>
          <ul className="divide-y divide-line-soft">
            {phoneChecklist.map((item) => (
              <li key={item.label} className="flex items-start gap-3 py-[11px] text-[15px] leading-snug">
                <Chip tone={item.done ? "ok" : "info"}>{item.done ? "Done" : "Waiting"}</Chip>
                <span>
                  {item.label}
                  {item.note && <span className="block text-[13px] text-muted">{item.note}</span>}
                </span>
              </li>
            ))}
          </ul>
          <h3 className={GROUP_HEADING}>You do</h3>
          <div className="divide-y divide-line-soft">
            {nurseChecklist.map((item) => (
              <ChoiceRow
                key={item.label}
                type="checkbox"
                label={item.label}
                description={item.note}
                defaultChecked={item.done}
                className="py-[11px]!"
              />
            ))}
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-3">
            <Button disabled={done < items.length}>Finish setup</Button>
            <span className="text-sm text-muted">Available once every item is done.</span>
          </div>
        </Card>
      </div>
      <p className="text-[13px] text-muted">Sample data</p>
    </>
  );
}
