import { ok } from "@/server/api-response";
import { getToday } from "@/server/care/today-service";
import { withErrorHandler } from "@/server/errors/error-handler";

export const GET = withErrorHandler(async () => ok(await getToday()));
