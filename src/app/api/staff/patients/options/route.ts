import { ok } from "@/server/api-response";
import { getNewPatientOptions } from "@/server/care/patient-service";
import { withErrorHandler } from "@/server/errors/error-handler";

export const GET = withErrorHandler(async () => ok(await getNewPatientOptions()));
