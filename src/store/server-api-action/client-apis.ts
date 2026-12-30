"use client";

import type { ApiResponse, ApiResult } from "@/types/api-type";
import axiosInstance from "@/utils/axios-config";
import clientErrorHandler from "@/utils/axios-config/interceptors/client-error-handler";
import { PATIENT_API, PATIENT_AUTH_API_ROOT, STAFF_AUTH_API_ROOT } from "@/utils/constant";

/** One refresh at a time, shared by every call that needs it: a refresh token works once. */
let refreshing: Promise<boolean> | null = null;

const refreshSession = () => {
  refreshing ??= (axiosInstance.post(PATIENT_API.REFRESH) as Promise<unknown>)
    .then((res) => (res as ApiResult<null>).success)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

/**
 * Resolves with the successful reply. A call refused because the access token expired is
 * repeated after a refresh. A failure is shown to the user and thrown.
 */
const handle = async <T>(url: string, send: () => Promise<unknown>) => {
  let res = (await send()) as ApiResult<T>;
  if (res.status === 401 &&
    !url.startsWith(PATIENT_AUTH_API_ROOT) &&
    !url.startsWith(STAFF_AUTH_API_ROOT) && (await refreshSession())) {
    res = (await send()) as ApiResult<T>;
  }
  if (res.success && res.data?.success) {
    return { success: true, data: res.data as ApiResponse<T> };
  }
  throw new Error(clientErrorHandler(res));
};

export const get = <T>(url: string, params?: object) =>
  handle<T>(url, () => axiosInstance.get(url, { params }));
export const post = <T>(url: string, body?: object) => handle<T>(url, () => axiosInstance.post(url, body));
export const put = <T>(url: string, body?: object) => handle<T>(url, () => axiosInstance.put(url, body));
export const patch = <T>(url: string, body?: object) => handle<T>(url, () => axiosInstance.patch(url, body));
export const deleteApi = <T>(url: string) => handle<T>(url, () => axiosInstance.delete(url));
