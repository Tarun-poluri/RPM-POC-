"use client";

import type { NotificationData } from "@/types/notification-type";
import { apiFailure } from "@/utils/api-failure";
import { STAFF_API } from "@/utils/constant";
import { setNotifications } from "../reducers/notification-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const loadNotifications = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.get<NotificationData>(STAFF_API.NOTIFICATIONS);
    if (res.data.data) {
      dispatch(setNotifications(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const markNotificationsRead = (ids: string[]) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<NotificationData>(STAFF_API.NOTIFICATIONS_READ, { ids });
    if (res.data.data) {
      dispatch(setNotifications(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
