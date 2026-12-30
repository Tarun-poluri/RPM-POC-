import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { retryMessage } from "@/server/platform/system-service";
import type { PatientRouteContext } from "@/types/api-type";

export const POST = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await retryMessage((await params).id), "Recorded again in test mode. Nothing was sent."),
);
