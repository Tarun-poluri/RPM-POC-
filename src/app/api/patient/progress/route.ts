import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProgress } from "@/server/patient/overview-service";

export const GET = withErrorHandler(async () => ok(await getProgress()));
