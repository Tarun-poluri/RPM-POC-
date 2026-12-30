import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { receiveWatchEvent } from "@/server/watch/rook-service";
import { ROOK_SIGNATURE_HEADER } from "@/utils/constant";

/** Watch data from ROOK. No session: the body's signature is checked instead (BR-01). */
export const POST = withErrorHandler(async (request) => {
  const result = await receiveWatchEvent(await request.text(), request.headers.get(ROOK_SIGNATURE_HEADER));
  return ok({ result });
});
