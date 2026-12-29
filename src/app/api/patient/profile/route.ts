import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getProfile } from "@/server/patient/profile-service";

export const GET = withErrorHandler(async () => ok(await getProfile()));
