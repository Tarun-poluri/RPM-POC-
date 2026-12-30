import "server-only";
import { fail } from "@/server/api-response";
import { AppError } from "./app-error";

/** `context` carries the address parameters of a route such as `[id]`. */
type Handler<Context> = (request: Request, context: Context) => Promise<Response>;

/** Wraps every endpoint so each failure leaves in the same shape and internals are never sent out. */
export const withErrorHandler =
  <Context = unknown>(handler: Handler<Context>): Handler<Context> =>
  async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof AppError) {
        return fail(error.status, error.message);
      }
      // Path and error type only: messages can carry patient data.
      console.error(
        `API error on ${new URL(request.url).pathname}:`,
        error instanceof Error ? error.name : "unknown",
      );
      return fail(500, "Something went wrong. Please try again.");
    }
  };
