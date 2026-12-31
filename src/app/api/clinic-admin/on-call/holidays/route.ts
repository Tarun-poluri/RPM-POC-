import { created, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { addHoliday } from "@/server/staff/on-call-service";

export const POST = withErrorHandler(async (request) =>
  created(await addHoliday(await readBody(request)), "Holiday added."),
);
