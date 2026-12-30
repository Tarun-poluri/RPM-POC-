import "server-only";
import { unwrap } from "@/server/patient/context";
import type { createClient } from "@/server/supabase";

/**
 * Records who did what, and to which patient code (BR-85). The database takes the staff member
 * from the session. Never put names, readings or other patient details in `action`.
 */
export async function writeAudit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  action: string,
  patientCode?: string,
): Promise<void> {
  unwrap(await supabase.rpc("rpm_write_audit", { p_action: action, p_patient_code: patientCode ?? null }));
}
