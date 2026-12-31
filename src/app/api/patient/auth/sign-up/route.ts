import { created, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { signUp } from "@/server/patient/auth-service";
import { parseSignUp } from "@/server/patient/auth-validation";

export const POST = withErrorHandler(async (request) => {
  const { email, password } = parseSignUp(await readBody(request));
  return created(await signUp(email, password), "Your account is ready.");
});
