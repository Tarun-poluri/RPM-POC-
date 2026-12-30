import { created, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { signUpAdmin } from "@/server/staff/sign-up-service";

export const POST = withErrorHandler(async (request) => {
  await signUpAdmin(await readBody(request));
  return created(null, "Account created. Please sign in.");
});
