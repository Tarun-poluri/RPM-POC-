import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { verifyCode } from "@/server/patient/auth-service";
import { parseVerifyCode } from "@/server/patient/auth-validation";

export const POST = withErrorHandler(async (request) => {
  const { mobile, code } = parseVerifyCode(await readBody(request));
  return ok(await verifyCode(mobile, code), "You're signed in.");
});
