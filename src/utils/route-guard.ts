import {
  CLINIC_ADMIN_API_ROOT,
  PATIENT_API_ROOT,
  PATIENT_AUTH_API_ROOT,
  PLATFORM_ADMIN_API_ROOT,
  PUBLIC_PATH,
  REDIRECT_PARAM,
  SESSION_ENDED_PARAM,
  STAFF_API_ROOT,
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

/** Who may call the endpoints under each root. */
const API_ROOTS: { root: string; allows: (role: Role) => boolean }[] = [
  { root: PATIENT_API_ROOT, allows: (role) => role === "patient" },
  { root: STAFF_API_ROOT, allows: (role) => role !== "patient" },
  { root: CLINIC_ADMIN_API_ROOT, allows: (role) => role === "clinic_admin" },
  { root: PLATFORM_ADMIN_API_ROOT, allows: (role) => role === "platform_admin" },
];

const toPage = (login: string, page: string) => ({
  type: "redirect" as const,
  to: `${login}?${REDIRECT_PARAM}=${encodeURIComponent(page)}`,
});

/**
 * What to do with a request, given who is asking. `role` is null when signed out.
 * `isVerified` says the second sign-in step was done, which staff need everywhere (BR-77).
 */
export function guardRoute(
  { pathname, search, searchParams }: URL,
  role: Role | null,
  isVerified = false,
): GuardAction {
  const needsCode = !!role && role !== "patient" && !isVerified;
  if (isUnder(pathname, "/api")) {
    if (isUnder(pathname, PATIENT_AUTH_API_ROOT) || isUnder(pathname, STAFF_AUTH_API_ROOT)) {
      return { type: "allow" };
    }
    const api = API_ROOTS.find(({ root }) => isUnder(pathname, root));
    if (!api) {
      return { type: "allow" };
    }
    if (!role) {
      return { type: "refuse", status: 401 };
    }
    return api.allows(role) && !needsCode ? { type: "allow" } : { type: "refuse", status: 403 };
  }

  if (PUBLIC_ROUTES.includes(pathname)) {
    // The code screen is only for staff who have given their password.
    if (pathname === PUBLIC_PATH.STAFF_CODE && !role) {
      return { type: "redirect", to: PUBLIC_PATH.STAFF_LOGIN };
    }
    // Half signed in, staff may still go back and use another account.
    const redirect =
      role && !needsCode && GUEST_ROUTES.includes(pathname) && !searchParams.has(SESSION_ENDED_PARAM);
    return redirect ? { type: "redirect", to: ROLE_ROUTES[role].home } : { type: "allow" };
  }

  // Every other page needs a session.
  if (!role) {
    const login = isUnder(pathname, ROLE_ROUTES.patient.root) ? PUBLIC_PATH.LOGIN : PUBLIC_PATH.STAFF_LOGIN;
    return toPage(login, pathname + search);
  }
  if (needsCode) {
    return toPage(PUBLIC_PATH.STAFF_CODE, pathname + search);
  }
  const otherRole = Object.values(ROLE_ROUTES).some(
    ({ root }) => root !== ROLE_ROUTES[role].root && isUnder(pathname, root),
  );
  return otherRole ? { type: "redirect", to: ROLE_ROUTES[role].home } : { type: "allow" };
}
