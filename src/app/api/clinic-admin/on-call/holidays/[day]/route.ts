import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { removeHoliday } from "@/server/staff/on-call-service";

export const DELETE = withErrorHandler<{ params: Promise<{ day: string }> }>(async (_request, { params }) =>
  ok(await removeHoliday((await params).day), "Holiday removed."),
);
