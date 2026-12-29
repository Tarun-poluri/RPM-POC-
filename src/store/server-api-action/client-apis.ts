"use client";

import type { ApiResponse, ApiResult } from "@/types/api-type";
import axiosInstance from "@/utils/axios-config";
import clientErrorHandler from "@/utils/axios-config/interceptors/client-error-handler";

/** Resolves with the successful reply. A failure is shown to the user and thrown. */
const handle = async <T>(request: Promise<unknown>) => {
  const res = (await request) as ApiResult<T>;
  if (res.success && res.data?.success) return { success: true, data: res.data as ApiResponse<T> };
  throw new Error(clientErrorHandler(res));
};

export const get = <T>(url: string, params?: object) => handle<T>(axiosInstance.get(url, { params }));
export const post = <T>(url: string, body?: object) => handle<T>(axiosInstance.post(url, body));
export const put = <T>(url: string, body?: object) => handle<T>(axiosInstance.put(url, body));
export const patch = <T>(url: string, body?: object) => handle<T>(axiosInstance.patch(url, body));
export const deleteApi = <T>(url: string) => handle<T>(axiosInstance.delete(url));
