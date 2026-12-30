"use client";

import { useReducer, useState } from "react";
import SimpleReactValidator from "simple-react-validator";
import { FORM_MESSAGES, FORM_RULES } from "@/utils/form-rules";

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
      }),
  );
  // The validator changes without React knowing, so the screen is redrawn by hand.
  const [version, forceUpdate] = useReducer((count: number) => count + 1, 0);

  // Reading `version` gives a new function after each forceUpdate, so the React Compiler
  // runs every message again instead of reusing its cached result.
  /** `label` is the input's own label, and starts the message exactly as written. */
  const message = (label: string, value: unknown, rules: string) => {
    const messages = Object.fromEntries(
      Object.entries(FORM_MESSAGES).map(([rule, text]) => [rule, `${label} ${text}`]),
    );
    return version >= 0 ? validator.message(label, value, rules, { messages }) : null;
  };

  const isValid = () => {
    if (validator.allValid()) {
      return true;
    }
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
