"use client";

import type { SystemStatus } from "@/types/system-type";
import { apiFailure } from "@/utils/api-failure";
import { PLATFORM_ADMIN_API } from "@/utils/constant";
import { setSystemStatus } from "../reducers/system-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const loadSystemStatus = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.get<SystemStatus>(PLATFORM_ADMIN_API.STATUS);
    if (res.data.data) {
      dispatch(setSystemStatus(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const retryMessage = (id: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<SystemStatus>(PLATFORM_ADMIN_API.retry(id));
    if (res.data.data) {
      dispatch(setSystemStatus(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
