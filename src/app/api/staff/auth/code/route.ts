import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { verifyStaffCode } from "@/server/staff/auth-service";
import { parseStaffCode } from "@/server/staff/auth-validation";

export const POST = withErrorHandler(async (request) => {
  const code = parseStaffCode(await readBody(request));
  return ok(await verifyStaffCode(code), "You're signed in.");
});
