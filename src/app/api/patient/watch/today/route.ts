import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getWatchToday } from "@/server/patient/profile-updates";

export const GET = withErrorHandler(async () => ok(await getWatchToday()));
