import "server-only";
import { AppError } from "@/server/errors/app-error";
import type { PatientAuthMode } from "@/types/api-type";
import { CODE_PATTERN, MOBILE_PATTERN } from "@/utils/constant";
import { isValidPhoneNumber } from "libphonenumber-js";

/** A number in E.164 form, e.g. "+919000000001". */
export const isMobile = (value: string) => {
  if (!value.startsWith("+")) {
    return false;
  }
  return value.startsWith("+91") ? MOBILE_PATTERN.test(value.slice(3)) : isValidPhoneNumber(value);
};

function parseMobile(value: unknown): string {
  if (typeof value !== "string" || !isMobile(value)) {
    throw new AppError(400, "Enter a valid mobile number.");
  }
  return value;
}

export function parseSendCode(body: Record<string, unknown>) {
  const mobile = parseMobile(body.mobile);
  const { mode } = body;
  if (mode !== "signin" && mode !== "signup") {
    throw new AppError(400, "Invalid request.");
  }
  return { mobile, mode: mode as PatientAuthMode };
}

export function parseVerifyCode(body: Record<string, unknown>) {
  const mobile = parseMobile(body.mobile);
  const { code } = body;
  if (typeof code !== "string" || !CODE_PATTERN.test(code)) {
    throw new AppError(400, "Enter the 6-digit code.");
  }
  return { mobile, code };
}
