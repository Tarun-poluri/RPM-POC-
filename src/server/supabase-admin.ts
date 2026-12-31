import "server-only";
import { createClient } from "@supabase/supabase-js";
import { config } from "@/utils/config";

/**
 * Supabase with the service-role key, which skips row-level security. Only for creating and
 * deactivating staff accounts, creating a patient's login, and for storing watch data through `rpm_ingest_watch_event`, and only
 * after the caller has been checked: a verified clinic admin, the admin sign-up (open to anyone), a patient
 * sign-up for an email staff have added, or a signed webhook. Read at run time, so the key never enters a bundle.
 */
export function createAdminClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set.");
  }
  return createClient(config.SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
