import "server-only";
import { AppError } from "@/server/errors/app-error";
import { CODE_PATTERN } from "@/utils/constant";

export function parseStaffSignIn(body: Record<string, unknown>) {
  const { email, password } = body;
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    throw new AppError(400, "Enter your email and password.");
  }
  return { email: email.trim(), password };
}

export function parseStaffCode(body: Record<string, unknown>) {
  const code = typeof body.code === "string" ? body.code.replace(/\s/g, "") : "";
  if (!CODE_PATTERN.test(code)) {
    throw new AppError(400, "Enter the 6-digit code.");
  }
  return code;
}
