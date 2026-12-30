import { ok, readBody } from "@/server/api-response";
import { getOnboarding, setOnboardingItem } from "@/server/care/onboarding-service";
import { AppError } from "@/server/errors/app-error";
import { withErrorHandler } from "@/server/errors/error-handler";
import type { PatientRouteContext } from "@/types/api-type";
import { NURSE_CHECKLIST_ITEMS } from "@/utils/constant";

export const GET = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await getOnboarding((await params).id)),
);

export const PUT = withErrorHandler<PatientRouteContext>(async (request, { params }) => {
  const { item, done } = await readBody(request);
  if (!NURSE_CHECKLIST_ITEMS.some(({ key }) => key === item)) {
    throw new AppError(400, "Checklist item is required");
  }
  if (typeof done !== "boolean") {
    throw new AppError(400, "Done is required");
  }
  return ok(await setOnboardingItem((await params).id, item as string, done), "Checklist updated.");
});
