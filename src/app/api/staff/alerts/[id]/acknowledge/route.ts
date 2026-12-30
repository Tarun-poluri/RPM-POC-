import { ok } from "@/server/api-response";
import { acknowledgeAlert } from "@/server/care/alert-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const POST = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await acknowledgeAlert((await params).id), "You own this alert now."),
);
