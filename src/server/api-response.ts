import "server-only";
import { NextResponse } from "next/server";
import type { ApiResponse } from "@/types/api-type";

/** Every endpoint answers in the same shape. */
const succeed = <T>(status: number, data: T, message: string) =>
  NextResponse.json({ success: true, message, data } satisfies ApiResponse<T>, { status });

/** 200: read, or changed. */
export const ok = <T>(data: T, message = "") => succeed(200, data, message);

/** 201: something new was saved. */
export const created = <T>(data: T, message = "") => succeed(201, data, message);

export const fail = (status: number, message: string) =>
  NextResponse.json({ success: false, message, data: null } satisfies ApiResponse<null>, { status });

/** The JSON body, or an empty object when it is missing or malformed. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}
