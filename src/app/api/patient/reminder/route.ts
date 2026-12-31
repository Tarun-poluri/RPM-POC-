import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";
import { saveReminder } from "@/server/patient/profile-updates";
import { parseReminder, patientChoices } from "@/server/patient/validation";

export const PUT = withErrorHandler(async (request) => {
  await saveReminder(parseReminder(await readBody(request), await patientChoices()));
  return ok(await getProfile(), "Reminder time saved.");
});
