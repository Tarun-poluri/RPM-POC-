import { ok } from "@/server/api-response";
import { withErrorHandler } from "@/server/errors/error-handler";
import { receiveRookDocument, receiveWatchEvent } from "@/server/watch/rook-service";
import { ROOK_HASH_HEADER, ROOK_SIGNATURE_HEADER } from "@/utils/constant";

/** Watch data from ROOK. No session: the body's signature is checked instead (BR-01). */
export const POST = withErrorHandler(async (request) => {
  const body = await request.text();
  const hash = request.headers.get(ROOK_HASH_HEADER);
  const result = hash
    ? await receiveRookDocument(body, hash)
    : await receiveWatchEvent(body, request.headers.get(ROOK_SIGNATURE_HEADER));
  return ok({ result });
});
