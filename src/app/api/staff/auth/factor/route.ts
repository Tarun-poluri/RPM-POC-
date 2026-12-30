import { created, ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { getFactor, startEnrolment } from "@/server/staff/auth-service";

export const GET = withErrorHandler(async () => ok(await getFactor()));

export const POST = withErrorHandler(async () =>
  created(await startEnrolment(), "Scan the code with your authenticator app."),
);
