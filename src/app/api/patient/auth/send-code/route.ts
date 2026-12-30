import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { sendCode } from "@/server/patient/auth-service";
import { parseSendCode } from "@/server/patient/auth-validation";

export const POST = withErrorHandler(async (request) => {
  const { mobile, mode } = parseSendCode(await readBody(request));
  await sendCode(mobile, mode);
  return ok(null, "We've sent a code to your phone.");
});
