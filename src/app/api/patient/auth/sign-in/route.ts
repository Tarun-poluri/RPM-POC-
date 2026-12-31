import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { signIn } from "@/server/patient/auth-service";
import { parseSignIn } from "@/server/patient/auth-validation";

export const POST = withErrorHandler(async (request) => {
  const { email, password } = parseSignIn(await readBody(request));
  return ok(await signIn(email, password), "You're signed in.");
});
