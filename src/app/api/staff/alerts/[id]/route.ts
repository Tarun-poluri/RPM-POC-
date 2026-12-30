import { ok } from "@/server/api-response";
import { getAlert } from "@/server/care/alert-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const GET = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await getAlert((await params).id)),
);
