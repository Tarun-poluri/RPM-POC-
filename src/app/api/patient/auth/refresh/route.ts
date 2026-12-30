import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { refreshSession } from "@/server/patient/auth-service";

export const POST = withErrorHandler(async () => {
  await refreshSession();
  return ok(null);
});
