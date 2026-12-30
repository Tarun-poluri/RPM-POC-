import { CLINIC_ADMIN_PATH, DOCTOR_PATH, NURSE_PATH, PATIENT_PATH, PLATFORM_ADMIN_PATH } from "@/utils/constant";
import type { Role } from "@/types/auth-type";

/** Where each role lands after signing in, and the only part of the app it may open. */
export const ROLE_ROUTES: Record<Role, { root: string; home: string }> = {
  patient: { root: "/patient", home: PATIENT_PATH.HOME },
  nurse: { root: "/nurse", home: NURSE_PATH.HOME },
  doctor: { root: "/doctor", home: DOCTOR_PATH.HOME },
  clinic_admin: { root: "/clinic-admin", home: CLINIC_ADMIN_PATH.HOME },
  platform_admin: { root: "/platform-admin", home: PLATFORM_ADMIN_PATH.HOME },
};

/**
 * The role in a verified access token. Staff roles live in `app_metadata`, which users cannot
 * change. Patients have no role there and sign in with a phone.
 */
export function roleFromClaims(claims: { app_metadata?: Record<string, unknown>; phone?: string }): Role | null {
  const role = claims.app_metadata?.role;
  if (typeof role === "string") {
    return role !== "patient" && role in ROLE_ROUTES ? (role as Role) : null;
  }
  return claims.phone ? "patient" : null;
}
