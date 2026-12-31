import { created, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { addShift } from "@/server/staff/on-call-service";

export const POST = withErrorHandler(async (request) =>
  created(await addShift(await readBody(request)), "Shift added to the rota."),
);
