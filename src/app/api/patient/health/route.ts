import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";
import { saveHealth } from "@/server/patient/profile-updates";
import { parseHealth } from "@/server/patient/validation";

export const PUT = withErrorHandler(async (request) => {
  await saveHealth(parseHealth(await readBody(request)));
  return ok(await getProfile(), "Your health answers are saved.");
});
