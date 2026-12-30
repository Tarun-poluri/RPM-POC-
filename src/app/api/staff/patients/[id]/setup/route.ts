import { ok } from "@/server/api-response";
import { getPatientSetup } from "@/server/care/onboarding-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const GET = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await getPatientSetup((await params).id)),
);
