import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getAudit } from "@/server/staff/audit-service";

export const GET = withErrorHandler(async (request) => {
  const params = new URL(request.url).searchParams;
  return ok(await getAudit(params.get("code"), params.get("page")));
});
