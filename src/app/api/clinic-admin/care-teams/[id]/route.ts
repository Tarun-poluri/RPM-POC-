import { ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { setClinicEmail } from "@/server/staff/team-service";
import type { PatientRouteContext } from "@/types/api-type";

export const PUT = withErrorHandler<PatientRouteContext>(async (request, { params }) => {
  const { email } = await readBody(request);
  return ok(await setClinicEmail((await params).id, email), "Clinic email saved.");
});
