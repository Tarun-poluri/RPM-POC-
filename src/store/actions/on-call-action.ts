"use client";

import type { NewHolidayInput, NewShiftInput, OnCallData } from "@/types/on-call-type";
import { apiFailure } from "@/utils/api-failure";
import { ON_CALL_API } from "@/utils/constant";
import { setOnCall } from "../reducers/on-call-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const addShift = (input: NewShiftInput) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<OnCallData>(ON_CALL_API.SHIFTS, input);
    if (res.data.data) {
      dispatch(setOnCall(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const removeShift = (id: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.deleteApi<OnCallData>(ON_CALL_API.shift(id));
    if (res.data.data) {
      dispatch(setOnCall(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const addHoliday = (input: NewHolidayInput) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<OnCallData>(ON_CALL_API.HOLIDAYS, input);
    if (res.data.data) {
      dispatch(setOnCall(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const removeHoliday = (day: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.deleteApi<OnCallData>(ON_CALL_API.holiday(day));
    if (res.data.data) {
      dispatch(setOnCall(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
