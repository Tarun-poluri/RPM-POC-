import { ok, readBody } from "@/server/api-response";
import { getOnboarding, setOnboardingItem } from "@/server/care/onboarding-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";

export const GET = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await getOnboarding((await params).id)),
);

export const PUT = withErrorHandler<PatientRouteContext>(async (request, { params }) => {
  const { item, done } = await readBody(request);
  return ok(await setOnboardingItem((await params).id, item, done), "Checklist updated.");
});
