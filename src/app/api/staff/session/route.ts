import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getStaffSession } from "@/server/staff/session-service";

export const GET = withErrorHandler(async () => ok(await getStaffSession()));

/** The screen says the user is active. The route guard records it before this answers. */
export const POST = withErrorHandler(async () => ok(null));
