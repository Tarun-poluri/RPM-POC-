import { ok, readBody } from "@/server/api-response";
import { setPatientEmail } from "@/server/care/patient-service";
import { withErrorHandler } from "@/server/errors/error-handler";
import { parseEmail } from "@/server/patient/auth-validation";
import type { PatientRouteContext } from "@/types/api-type";

export const PUT = withErrorHandler<PatientRouteContext>(async (request, { params }) => {
  const { email } = await readBody(request);
  return ok(await setPatientEmail((await params).id, parseEmail(email)), "Email saved.");
});
