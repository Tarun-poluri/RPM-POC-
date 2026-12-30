import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { listNotifications } from "@/server/staff/notification-service";

export const GET = withErrorHandler(async () => ok(await listNotifications()));
