import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getSystemStatus } from "@/server/platform/system-service";

export const GET = withErrorHandler(async () => ok(await getSystemStatus()));
