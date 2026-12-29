"use client";

import type { ApiResult } from "@/types/api-type";
import { forError } from "@/utils/common-service";
import { ERROR_MESSAGE, PATIENT_PATH, PUBLIC_PATH } from "@/utils/constant";

/** Shows a failed call to the user. A lost session on a patient page goes to sign-in. */
export default function clientErrorHandler(error: ApiResult<unknown>) {
  const message = error.message || error.data?.message || ERROR_MESSAGE.UNKNOWN;
  forError(message);
  const patientRoot = PATIENT_PATH.HOME.slice(0, PATIENT_PATH.HOME.lastIndexOf("/"));
  if (error.status === 401 && window.location.pathname.startsWith(patientRoot)) {
    window.location.assign(PUBLIC_PATH.LOGIN);
  }
  return message;
}
