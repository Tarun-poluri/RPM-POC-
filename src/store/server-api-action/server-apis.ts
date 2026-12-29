import "server-only";
import { connection } from "next/server";
import type { ApiResult } from "@/types/api-type";
import axios from "@/utils/axios-config";

/**
 * Reads used by server pages, so data is there before the page renders.
 * Not "use server": that would let any browser ask this server to make requests.
 */
export const get = async <T>(url: string, params?: object) => {
  // Never prerender: the answer depends on who is asking.
  await connection();
  return (await axios.get(url, { params })) as unknown as ApiResult<T>;
};
