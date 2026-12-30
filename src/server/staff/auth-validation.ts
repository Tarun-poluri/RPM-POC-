import "server-only";
import { AppError } from "@/server/errors/app-error";

export function parseStaffSignIn(body: Record<string, unknown>) {
  const { email, password } = body;
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    throw new AppError(400, "Enter your email and password.");
  }
  return { email: email.trim(), password };
}
