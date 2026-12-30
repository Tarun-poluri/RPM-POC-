import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { signInStaff } from "@/server/staff/auth-service";
import { parseStaffSignIn } from "@/server/staff/auth-validation";

export const POST = withErrorHandler(async (request) => {
  const { email, password } = parseStaffSignIn(await readBody(request));
  return ok(await signInStaff(email, password), "You're signed in.");
});
