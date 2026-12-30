import type { NextRequest } from "next/server";
import { clearAuthCookies, guardResponse, isSignInPage, verifySession } from "@/utils/proxy-services";
import { guardRoute } from "@/utils/route-guard";

/** Route guard: verifies and refreshes the session, then allows, redirects by role, or refuses. */
export default async function proxy(request: NextRequest) {
  const { response, role, isVerified, isDead } = await verifySession(request);
  const action = guardRoute(request.nextUrl, role, isVerified);
  const result = action.type === "allow" ? response : guardResponse(request, action, response);

  const goesToSignIn =
    action.type === "redirect"
      ? isSignInPage(new URL(action.to, request.url).pathname)
      : action.type === "allow" && isSignInPage(request.nextUrl.pathname);
  if (isDead && goesToSignIn) {
    clearAuthCookies(request, result);
  }
  return result;
}

export const config = {
  // Everything but the build output and pictures, which signed-out visitors need too.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|gif)$).*)"],
};
