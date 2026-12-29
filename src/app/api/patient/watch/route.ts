import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";
import { setWatchLink } from "@/server/patient/profile-updates";
import { parseWatch } from "@/server/patient/validation";

export const PUT = withErrorHandler(async (request) => {
  const { linked, email } = parseWatch(await readBody(request));
  await setWatchLink(linked, email);
  return ok(await getProfile(), "Watch status updated.");
});
