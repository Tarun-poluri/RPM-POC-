"use client";

import { useReducer, useState } from "react";
import SimpleReactValidator from "simple-react-validator";

/** Form validation with `simple-react-validator`. */
export function useValidator() {
  const [validator] = useState(
    () =>
      new SimpleReactValidator({
        element: (message) => <span className="mt-1.5 block text-sm text-urgent-dark">{message}</span>,
      }),
  );
  // The validator changes without React knowing, so the screen is redrawn by hand.
  const [version, forceUpdate] = useReducer((count: number) => count + 1, 0);

  // Reading `version` gives a new function after each forceUpdate, so the React Compiler
  // runs every message again instead of reusing its cached result.
  const message = (field: string, value: unknown, rules: Parameters<typeof validator.message>[2]) =>
    version >= 0 ? validator.message(field, value, rules) : null;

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
