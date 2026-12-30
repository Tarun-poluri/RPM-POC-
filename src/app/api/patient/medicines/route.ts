import { created, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";
import { addMedicine } from "@/server/patient/profile-updates";
import { parseMedicine } from "@/server/patient/validation";

export const POST = withErrorHandler(async (request) => {
  const { name, schedule } = parseMedicine(await readBody(request));
  await addMedicine(name, schedule);
  return created(await getProfile(), "Medicine added.");
});
