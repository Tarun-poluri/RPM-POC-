import { created, ok, readBody } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { addMember, getTeam } from "@/server/staff/team-service";

export const GET = withErrorHandler(async () => ok(await getTeam()));

export const POST = withErrorHandler(async (request) =>
  created(await addMember(await readBody(request)), "Account created. They set up their login code at first sign-in."),
);
