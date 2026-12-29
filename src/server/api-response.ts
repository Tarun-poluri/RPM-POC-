import "server-only";
import { NextResponse } from "next/server";
import type { ApiResponse } from "@/types/api-type";

/** Every endpoint answers in the same shape. */
export const ok = <T>(data: T, message = "") =>
  NextResponse.json({ success: true, message, data } satisfies ApiResponse<T>);

export const fail = (status: number, message: string) =>
  NextResponse.json({ success: false, message, data: null } satisfies ApiResponse<null>, { status });

/** The JSON body, or an empty object when it is missing or malformed. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}
