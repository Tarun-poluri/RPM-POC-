import { created, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { createCheckin } from "@/server/patient/checkin-service";
import { parseCheckin } from "@/server/patient/validation";

export const POST = withErrorHandler(async (request) =>
  created(await createCheckin(parseCheckin(await readBody(request))), "Your check-in is saved."),
);
