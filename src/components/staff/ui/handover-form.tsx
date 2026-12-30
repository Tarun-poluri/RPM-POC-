"use client";

import { useRef, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/form-field";
import { handOverAlert } from "@/store/actions/staff-alert-action";
import { useAppDispatch } from "@/store/hooks";
import type { HandoverFormProps } from "@/types/components/staff-type";
import type { AlertColleague } from "@/types/staff-alert-type";
import { forError, forSuccess } from "@/utils/common-service";

const CHOOSE = "Choose one";
const labelOf = (person: AlertColleague) => `${person.name} (${person.role})`;

export default function HandoverForm({ alertId, colleagues }: HandoverFormProps) {
  const dispatch = useAppDispatch();
  const [, forceUpdate] = useState(0);
  const validator = useRef(
    new SimpleReactValidator({
      autoForceUpdate: { forceUpdate: () => forceUpdate((prev) => prev + 1) },
      messages: { required: ":attribute is required" },
      element: (text: string) => (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
          {text.charAt(0).toUpperCase() + text.slice(1)}
        </span>
      ),
    }),
  );
  const [staffId, setStaffId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const chosen = colleagues.find((person) => person.id === staffId);

  const handOver = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validator.current.allValid()) {
      setIsLoading(true);
      try {
        const res = await dispatch(handOverAlert(alertId, staffId));
        if (!res.success) {
          return;
        }
        forSuccess(res.message);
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
    <form className="flex flex-col gap-3" onSubmit={handOver} noValidate>
      <SelectField
        label="Hand over to"
        options={[CHOOSE, ...colleagues.map(labelOf)]}
        value={chosen ? labelOf(chosen) : CHOOSE}
        onChange={(event) => setStaffId(colleagues.find((person) => labelOf(person) === event.target.value)?.id ?? "")}
        onBlur={() => validator.current.showMessageFor("staff member")}
        hint={validator.current.message("staff member", staffId, "required")}
      />
      <Button type="submit" variant="ghost" disabled={isLoading}>
        {isLoading ? "Please wait…" : "Hand over"}
      </Button>
    </form>
  );
}
