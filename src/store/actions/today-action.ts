"use client";

import type { TodayData } from "@/types/today-type";
import { apiFailure } from "@/utils/api-failure";
import { STAFF_API } from "@/utils/constant";
import { setToday } from "../reducers/today-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const loadToday = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.get<TodayData>(STAFF_API.TODAY);
    if (res.data.data) {
      dispatch(setToday(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
