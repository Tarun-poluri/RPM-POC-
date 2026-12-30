import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { deactivateMember } from "@/server/staff/team-service";
import type { PatientRouteContext } from "@/types/api-type";

/** The only change: deactivating. Accounts are never deleted (BR-86). */
export const PATCH = withErrorHandler<PatientRouteContext>(async (_request, { params }) =>
  ok(await deactivateMember((await params).id), "Account deactivated."),
);
