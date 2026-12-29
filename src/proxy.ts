import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/utils/proxy-services";
import { PUBLIC_PATH } from "@/utils/constant";

/** Patient pages need a session. Staff pages are still open until staff sign-in is built. */
export default async function proxy(request: NextRequest) {
  const { response, signedIn } = await updateSession(request);
  if (signedIn) return response;
  return NextResponse.redirect(new URL(PUBLIC_PATH.LOGIN, request.url));
}

export const config = {
  matcher: ["/patient/:path*"],
};
