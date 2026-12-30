import { ok } from "@/server/api-response";
import { getPatient } from "@/server/care/patient-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const GET = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await getPatient((await params).id)),
);
