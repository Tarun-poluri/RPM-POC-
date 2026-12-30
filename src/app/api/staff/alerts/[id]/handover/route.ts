import { ok, readBody } from "@/server/api-response";
import { handOverAlert } from "@/server/care/alert-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const POST = withErrorHandler<PatientRouteContext>(async (request, { params }) => {
  const { staffId } = await readBody(request);
  return ok(await handOverAlert((await params).id, staffId), "Alert handed over.");
});
