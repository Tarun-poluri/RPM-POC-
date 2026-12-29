import "server-only";
import { config } from "@/utils/config";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Supabase client for one API request. It acts as the signed-in user, so RLS applies.
 * The browser never talks to Supabase, so the session cookies are hidden from scripts.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    config.SUPABASE_URL,
    config.SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, {
              ...options,
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
            }),
          );
        },
      },
    },
  );
}
