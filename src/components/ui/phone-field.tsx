"use client";

import { useState } from "react";
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumber,
  type Country,
} from "react-phone-number-input";
import countryNames from "react-phone-number-input/locale/en.json";
import { TextField } from "@/components/ui/form-field";
import { DEFAULT_COUNTRY } from "@/utils/phone";
import type { PhoneFieldProps } from "@/types/components/ui-type";

const COUNTRIES = getCountries()
  .map((code) => ({ code, name: countryNames[code] }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

/** Phone number with a country code dropdown. The value is in E.164 form, or "" when empty. */
export default function PhoneField({ value, onChange, readOnly, ...props }: PhoneFieldProps) {
  // Kept here, so the choice survives while the number is empty.
  const [country, setCountry] = useState<Country>(
    () => parsePhoneNumber(value)?.country ?? DEFAULT_COUNTRY,
  );
  const dialCode = `+${getCountryCallingCode(country)}`;
  const digits = value.startsWith(dialCode) ? value.slice(dialCode.length) : "";
  const join = (code: string, number: string) => (number ? `${code}${number}` : "");

  return (
    <TextField
      {...props}
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      maxLength={country === "IN" ? 10 : 15}
      readOnly={readOnly}
      value={digits}
      onChange={(event) => onChange(join(dialCode, event.target.value.replace(/\D/g, "")))}
      prefix={
        <span className="relative flex items-center gap-1.5">
          {dialCode}
          <span aria-hidden="true" className="text-xs text-muted">
            ▼
          </span>
          {/* The real dropdown lies over the code, so the list can show country names. */}
          <select
            aria-label="Country code"
            className="absolute -inset-x-4 -inset-y-3 cursor-pointer opacity-0 disabled:cursor-default"
            disabled={readOnly}
            value={country}
            onChange={(event) => {
              const next = event.target.value as Country;
              setCountry(next);
              onChange(join(`+${getCountryCallingCode(next)}`, digits));
            }}
          >
            {COUNTRIES.map(({ code, name }) => (
              <option key={code} value={code}>
                {name} (+{getCountryCallingCode(code)})
              </option>
            ))}
          </select>
        </span>
      }
    />
  );
}
