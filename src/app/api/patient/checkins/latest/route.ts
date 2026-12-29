import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getLatestCheckin } from "@/server/patient/checkin-service";

export const GET = withErrorHandler(async () => ok(await getLatestCheckin()));
