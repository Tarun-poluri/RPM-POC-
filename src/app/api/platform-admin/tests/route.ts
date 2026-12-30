import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getScenarioRun } from "@/server/platform/scenario-service";

export const GET = withErrorHandler(async () => ok(await getScenarioRun()));
