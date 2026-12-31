import { created, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { createCheckin } from "@/server/patient/checkin-service";
import { parseCheckin, patientChoices } from "@/server/patient/validation";

export const POST = withErrorHandler(async (request) => {
  const input = parseCheckin(await readBody(request), await patientChoices());
  return created(await createCheckin(input), "Your check-in is saved.");
});
