import "server-only";
import { fail } from "@/server/api-response";
import { AppError } from "./app-error";

type Handler = (request: Request) => Promise<Response>;

/** Wraps every endpoint so each failure leaves in the same shape and internals are never sent out. */
export const withErrorHandler =
  (handler: Handler): Handler =>
  async (request) => {
    try {
      return await handler(request);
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
