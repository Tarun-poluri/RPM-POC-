import { ok, readBody } from "@/server/api-response";
import { getLimits, setLimits } from "@/server/care/limits-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const GET = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await getLimits((await params).id)),
);

export const PUT = withErrorHandler<PatientRouteContext>(async (request, { params }) =>
  ok(await setLimits((await params).id, await readBody(request)), "Limits saved."),
);
