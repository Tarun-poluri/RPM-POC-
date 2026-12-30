import { ok, readBody } from "@/server/api-response";
import { resolveAlert } from "@/server/care/alert-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const POST = withErrorHandler<PatientRouteContext>(async (request, { params }) => {
  const { outcome, note } = await readBody(request);
  return ok(await resolveAlert((await params).id, outcome, note), "Alert resolved.");
});
