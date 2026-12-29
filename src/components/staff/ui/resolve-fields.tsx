import ChoiceRow from "@/components/ui/choice-row";
import { TextAreaField } from "@/components/ui/form-field";
import type { ResolveFieldsProps } from "@/types/components/staff-type";

/** Outcome radios and note, used when resolving an alert. */
export default function ResolveFields({ outcomes, selected, note }: ResolveFieldsProps) {
  return (
    <>
      <fieldset>
        <legend className="sr-only">Outcome</legend>
        {outcomes.map((outcome) => (
          <ChoiceRow
            key={outcome}
            type="radio"
            name="outcome"
            label={outcome}
            defaultChecked={outcome === selected}
          />
        ))}
      </fieldset>
      <TextAreaField label="Note" defaultValue={note} />
    </>
  );
}
