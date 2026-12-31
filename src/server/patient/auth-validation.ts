import "server-only";
import { AppError } from "@/server/errors/app-error";
import { EMAIL_PATTERN, LIMITS, PASSWORD_PATTERN } from "@/utils/constant";

export const isEmail = (value: string) => EMAIL_PATTERN.test(value) && value.length <= LIMITS.EMAIL;

/** The email as it is stored: trimmed and in lower case. */
export function parseEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!isEmail(email)) {
    throw new AppError(400, "Email must be a valid email address");
  }
  return email;
}

export function parseSignIn(body: Record<string, unknown>) {
  const email = parseEmail(body.email);
  const { password } = body;
  if (typeof password !== "string" || !password) {
    throw new AppError(400, "Password is required");
  }
  return { email, password };
}

/** A new password must also be strong enough. */
export function parseSignUp(body: Record<string, unknown>) {
  const credentials = parseSignIn(body);
  if (!PASSWORD_PATTERN.test(credentials.password)) {
    throw new AppError(400, "Password must be at least 8 characters, with a letter and a number");
  }
  return credentials;
}
