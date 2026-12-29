"use client";

import { useReducer, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { FORM_RULES } from "@/utils/form-rules";

/** Form validation with `simple-react-validator`. */
export function useValidator() {
  const [validator] = useState(
    () =>
      new SimpleReactValidator({
        element: (message) => (
          <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
            {message}
          </span>
        ),
        validators: FORM_RULES,
        messages: { required: "This is needed." },
      }),
  );
  // The validator changes without React knowing, so the screen is redrawn by hand.
  const [version, forceUpdate] = useReducer((count: number) => count + 1, 0);

  // Reading `version` gives a new function after each forceUpdate, so the React Compiler
  // runs every message again instead of reusing its cached result.
  /** `text` replaces the library's wording, for choices where "field" reads badly. */
  const message = (field: string, value: unknown, rules: string | string[], text?: string) =>
    version >= 0
      ? validator.message(field, value, rules, text ? { messages: { default: text } } : undefined)
      : null;

  const isValid = () => {
    if (validator.allValid()) return true;
    validator.showMessages();
    forceUpdate();
    return false;
  };

  /** Forgets the fields and hides their messages, for a form that changes its fields. */
  const reset = () => {
    validator.purgeFields();
    validator.hideMessages();
    forceUpdate();
  };

  return { message, isValid, reset };
}
