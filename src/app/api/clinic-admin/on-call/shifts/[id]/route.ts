import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { removeShift } from "@/server/staff/on-call-service";
import type { PatientRouteContext } from "@/types/api-type";

export const DELETE = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await removeShift((await params).id), "Shift removed."),
);
