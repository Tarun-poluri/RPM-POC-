import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { readNotifications } from "@/server/notifications/notification-service";

export const POST = withErrorHandler(async (request) => ok(await readNotifications(await readBody(request))));
