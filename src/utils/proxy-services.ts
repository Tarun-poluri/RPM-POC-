import "server-only";
import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { config } from "@/utils/config";
import { ERROR_MESSAGE, PUBLIC_PATH } from "@/utils/constant";
import { roleFromClaims } from "@/utils/roles";
import { sessionCookie } from "@/utils/session-cookie";
import type { GuardAction } from "@/utils/route-guard";

const isAuthCookie = (name: string) => name.startsWith("sb-") && name.includes("-auth-token");

/**
 * Checks the access token and its signature. A token that has expired, or is about to, is first
 * exchanged using the refresh token, and both cookies are rewritten on `response`.
 */
export async function verifySession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const hadSession = request.cookies.getAll().some(({ name }) => isAuthCookie(name));
  const supabase = createServerClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, sessionCookie(value, options)),
        );
      },
    },
  });
  const { data, error } = await supabase.auth.getClaims();
  const role = data?.claims ? roleFromClaims(data.claims) : null;
  // A tampered or dead session is removed. A network failure is not a reason to sign out.
  const isDead = hadSession && !role && !(error && isAuthRetryableFetchError(error));
  return { response, role, isDead };
}

/** The response for a request the guard stopped, keeping renewed or removed cookies. */
export function guardResponse(
  request: NextRequest,
  action: Exclude<GuardAction, { type: "allow" }>,
  session: NextResponse,
) {
  const response =
    action.type === "redirect"
      ? NextResponse.redirect(new URL(action.to, request.url))
      : NextResponse.json(
          {
            success: false,
            message: action.status === 401 ? ERROR_MESSAGE.SIGNED_OUT : ERROR_MESSAGE.FORBIDDEN,
            data: null,
          },
          { status: action.status },
        );
  session.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return response;
}

export function clearAuthCookies(request: NextRequest, response: NextResponse) {
  request.cookies
    .getAll()
    .filter(({ name }) => isAuthCookie(name))
    .forEach(({ name }) => response.cookies.delete(name));
}

export const isSignInPage = (pathname: string) =>
  pathname === PUBLIC_PATH.LOGIN || pathname === PUBLIC_PATH.STAFF_LOGIN;
