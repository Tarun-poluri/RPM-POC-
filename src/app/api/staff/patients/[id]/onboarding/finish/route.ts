import { ok } from "@/server/api-response";
import { finishOnboarding } from "@/server/care/onboarding-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const POST = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await finishOnboarding((await params).id), "Setup finished."),
);
