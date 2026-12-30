import "server-only";
import { redirect } from "next/navigation";
import type { ApiResult } from "@/types/api-type";
import { ERROR_MESSAGE, PUBLIC_PATH, SESSION_ENDED_PARAM } from "@/utils/constant";

/** The data of a server-side read. A lost session goes to sign-in; other failures reach `error.tsx`. */
export function serverData<T>(res: ApiResult<T>, login: string = PUBLIC_PATH.LOGIN): T {
  if (res.status === 401 || res.status === 403) {
    redirect(`${login}?${SESSION_ENDED_PARAM}=ended`);
  }
  const data = res.data?.data;
  if (!res.success || !res.data?.success || data === null || data === undefined) {
    throw new Error(res.message || res.data?.message || ERROR_MESSAGE.UNKNOWN);
  }
  return data;
}
