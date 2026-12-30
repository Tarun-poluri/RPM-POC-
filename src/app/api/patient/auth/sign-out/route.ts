import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { signOut } from "@/server/patient/auth-service";

export const POST = withErrorHandler(async () => {
  await signOut();
  return ok(null, "You've signed out.");
});
