import "server-only";
import { isValidPhoneNumber } from "libphonenumber-js";
import { AppError } from "@/server/errors/app-error";
import { createAdminClient } from "@/server/supabase-admin";
import { LIMITS, MOBILE_PATTERN, PASSWORD_PATTERN } from "@/utils/constant";

const EMAIL_TAKEN = "An account with this email already exists.";

/**
 * Makes the sign-in and the staff record. The caller has already checked who is asking and which
 * role they may create; `role` never comes straight from a request.
 */
export async function createStaffAccount(
  body: Record<string, unknown>,
  role: "nurse" | "doctor" | "clinic_admin" | "platform_admin",
  careTeamId: string | null,
) {
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const name = text(body.name);
  const email = text(body.email).toLowerCase();
  const mobile = text(body.mobile);
  const password = typeof body.password === "string" ? body.password : "";

  // The same rules and messages as the forms.
  if (!/^\p{L}[\p{L}\p{M} .'-]+$/u.test(name) || name.length > LIMITS.NAME) {
    throw new AppError(400, "Full name must be at least 2 letters, with no numbers");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > LIMITS.EMAIL) {
    throw new AppError(400, "Email must be a valid email address");
  }
  const isMobile = mobile.startsWith("+91") ? MOBILE_PATTERN.test(mobile.slice(3)) : isValidPhoneNumber(mobile);
  if (!mobile.startsWith("+") || !isMobile) {
    throw new AppError(400, "Mobile number must be a valid number for the chosen country");
  }
  if (!PASSWORD_PATTERN.test(password)) {
    throw new AppError(400, "Password must be at least 8 characters, with a letter and a number");
  }

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role },
  });
  if (error) {
    if (error.code === "email_exists") {
      throw new AppError(409, EMAIL_TAKEN);
    }
    if (error.code === "weak_password") {
      throw new AppError(400, "Choose a stronger password.");
    }
    throw new Error("The account could not be created.");
  }

  const saved = await admin
    .from("rpm_staff")
    .insert({
      auth_user_id: data.user.id,
      role,
      care_team_id: careTeamId,
      full_name: name,
      email,
      mobile,
      status: "active",
    })
    .select("id")
    .single();
  if (saved.error) {
    // No staff record, so the sign-in just made is taken back.
    await admin.auth.admin.deleteUser(data.user.id);
    if (saved.error.code === "23505") {
      throw new AppError(409, EMAIL_TAKEN);
    }
    throw new Error("The staff record could not be saved.");
  }
  return { id: saved.data.id as string, name };
}
