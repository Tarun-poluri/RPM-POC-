import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";
import { getWatchConnection, setWatchLink } from "@/server/patient/profile-updates";
import { parseWatch } from "@/server/patient/validation";

export const PUT = withErrorHandler(async (request) => {
  const { linked } = parseWatch(await readBody(request));
  await setWatchLink(linked);
  return ok(await getProfile(), "Watch status updated.");
});

/** A new link and QR code each time, so a POST. */
export const POST = withErrorHandler(async () => ok(await getWatchConnection()));
