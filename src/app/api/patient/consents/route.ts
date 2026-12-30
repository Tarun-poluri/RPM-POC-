import { created } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";
import { giveConsent } from "@/server/patient/profile-updates";

export const POST = withErrorHandler(async () => {
  await giveConsent();
  return created(await getProfile(), "Your consent is recorded.");
});
