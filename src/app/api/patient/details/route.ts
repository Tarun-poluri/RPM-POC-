import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";
import { saveDetails } from "@/server/patient/profile-updates";
import { parseDetails, patientChoices } from "@/server/patient/validation";

export const PUT = withErrorHandler(async (request) => {
  await saveDetails(parseDetails(await readBody(request), await patientChoices()));
  return ok(await getProfile(), "Your details are saved.");
});
