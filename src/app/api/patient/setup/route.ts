import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";
import { completeSetup } from "@/server/patient/profile-updates";

export const POST = withErrorHandler(async () => {
  await completeSetup();
  return ok(await getProfile(), "Setup finished.");
});
