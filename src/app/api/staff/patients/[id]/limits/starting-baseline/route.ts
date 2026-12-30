import { created, readBody } from "@/server/api-response";
import { setStartingBaseline } from "@/server/care/limits-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const POST = withErrorHandler<PatientRouteContext>(async (request, { params }) =>
  created(await setStartingBaseline((await params).id, await readBody(request)), "Starting baseline saved."),
);
