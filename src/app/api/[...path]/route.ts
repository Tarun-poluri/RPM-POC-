import { fail } from "@/server/api-response";

/** Any address under /api that has no endpoint answers 404 in the usual shape. */
const notFound = () => fail(404, "Not found.");

export { notFound as DELETE, notFound as GET, notFound as PATCH, notFound as POST, notFound as PUT };
