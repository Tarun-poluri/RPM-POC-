"use client";

import type { AlertDetail, ResolveInput } from "@/types/staff-alert-type";
import { apiFailure } from "@/utils/api-failure";
import { STAFF_ALERT_API } from "@/utils/constant";
import * as staffAlertReducer from "../reducers/staff-alert-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const loadAlert = (id: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.get<AlertDetail>(STAFF_ALERT_API.detail(id));
    if (res.data.data) {
      dispatch(staffAlertReducer.setAlert(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const acknowledgeAlert = (id: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<AlertDetail>(STAFF_ALERT_API.acknowledge(id));
    if (res.data.data) {
      dispatch(staffAlertReducer.setAlert(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const handOverAlert = (id: string, staffId: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<AlertDetail>(STAFF_ALERT_API.handover(id), { staffId });
    if (res.data.data) {
      dispatch(staffAlertReducer.setAlert(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const resolveAlert = (id: string, input: ResolveInput) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<AlertDetail>(STAFF_ALERT_API.resolve(id), input);
    if (res.data.data) {
      dispatch(staffAlertReducer.setAlert(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
