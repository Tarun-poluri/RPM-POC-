import "server-only";
import { redirect } from "next/navigation";
import type { ApiResult } from "@/types/api-type";
import { ERROR_MESSAGE, PUBLIC_PATH } from "@/utils/constant";

/** The data of a server-side read. A lost session goes to sign-in; other failures reach `error.tsx`. */
export function serverData<T>(res: ApiResult<T>): T {
  if (res.status === 401 || res.status === 403) redirect(PUBLIC_PATH.LOGIN);
  const data = res.data?.data;
  if (!res.success || !res.data?.success || data === null || data === undefined) {
    throw new Error(res.message || res.data?.message || ERROR_MESSAGE.UNKNOWN);
  }
  return data;
}
