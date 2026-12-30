import { created, readBody } from "@/server/api-response";
import { excludeBaselineDays } from "@/server/care/baseline-service";
import { AppError } from "@/server/errors/app-error";
import { withErrorHandler } from "@/server/errors/error-handler";
import { daysAgo } from "@/server/patient/dates";
import type { PatientRouteContext } from "@/types/api-type";
import { BASELINE } from "@/utils/constant";

/** A real YYYY-MM-DD day. The round trip rejects days that do not exist. */
const isDay = (value: unknown): value is string => {
  const date = new Date(`${value}T00:00:00Z`);
  return typeof value === "string" && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const POST = withErrorHandler<PatientRouteContext>(async (request, { params }) => {
  const { from, to, reason } = await readBody(request);
  if (!isDay(from) || !isDay(to)) {
    throw new AppError(400, "Enter the first and last day.");
  }
  if (from > to || to > daysAgo(0)) {
    throw new AppError(400, "The last day can't be before the first day, or after today.");
  }
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 >= BASELINE.MAX_EXCLUDED_DAYS) {
    throw new AppError(400, `Leave out ${BASELINE.MAX_EXCLUDED_DAYS} days at most at a time.`);
  }
  if (typeof reason !== "string" || !reason.trim() || reason.trim().length > BASELINE.REASON_MAX) {
    throw new AppError(400, `Enter a reason of up to ${BASELINE.REASON_MAX} characters.`);
  }
  return created(
    await excludeBaselineDays((await params).id, { from, to, reason: reason.trim() }),
    "Days left out of the baseline.",
  );
});
