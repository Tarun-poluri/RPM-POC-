import {
  PATIENT_API_ROOT,
  PATIENT_AUTH_API_ROOT,
  PUBLIC_PATH,
  REDIRECT_PARAM,
  SESSION_ENDED_PARAM,
  STAFF_AUTH_API_ROOT,
} from "@/utils/constant";
import { ROLE_ROUTES } from "@/utils/roles";
import type { Role } from "@/types/auth-type";

export type GuardAction =
  | { type: "allow" }
  | { type: "redirect"; to: string }
  | { type: "refuse"; status: 401 | 403 };

const PUBLIC_ROUTES = Object.values(PUBLIC_PATH);
/** Public pages that make no sense once signed in. The start page stays open to everyone. */
const GUEST_ROUTES = PUBLIC_ROUTES.filter((path) => path !== PUBLIC_PATH.START);

const isUnder = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

/** What to do with a request, given who is asking. `role` is null when signed out. */
export function guardRoute({ pathname, search, searchParams }: URL, role: Role | null): GuardAction {
  if (isUnder(pathname, "/api")) {
    if (isUnder(pathname, PATIENT_AUTH_API_ROOT) || isUnder(pathname, STAFF_AUTH_API_ROOT)) return { type: "allow" };
    if (!isUnder(pathname, PATIENT_API_ROOT)) return { type: "allow" };
    if (!role) return { type: "refuse", status: 401 };
    return role === "patient" ? { type: "allow" } : { type: "refuse", status: 403 };
  }

  if (PUBLIC_ROUTES.includes(pathname)) {
    const redirect = role && GUEST_ROUTES.includes(pathname) && !searchParams.has(SESSION_ENDED_PARAM);
    return redirect ? { type: "redirect", to: ROLE_ROUTES[role].home } : { type: "allow" };
  }

  // Every other page needs a session.
  if (!role) {
    const login = isUnder(pathname, ROLE_ROUTES.patient.root) ? PUBLIC_PATH.LOGIN : PUBLIC_PATH.STAFF_LOGIN;
    return { type: "redirect", to: `${login}?${REDIRECT_PARAM}=${encodeURIComponent(pathname + search)}` };
  }
  const otherRole = Object.values(ROLE_ROUTES).some(
    ({ root }) => root !== ROLE_ROUTES[role].root && isUnder(pathname, root),
  );
  return otherRole ? { type: "redirect", to: ROLE_ROUTES[role].home } : { type: "allow" };
}
