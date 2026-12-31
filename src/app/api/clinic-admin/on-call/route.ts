import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getOnCall } from "@/server/staff/on-call-service";

export const GET = withErrorHandler(async () => ok(await getOnCall()));
