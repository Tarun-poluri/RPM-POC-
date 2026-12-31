"use client";

import type { AdminSignUpInput } from "@/types/team-type";
import { apiFailure } from "@/utils/api-failure";
import { PATIENT_API, STAFF_API } from "@/utils/constant";
import { clearNotifications } from "../reducers/notification-reducer";
import * as patientReducer from "../reducers/patient-reducer";
import { clearStaffPatient } from "../reducers/staff-patient-reducer";
import { clearSystemStatus } from "../reducers/system-reducer";
import { clearTeam } from "../reducers/team-reducer";
import { clearToday } from "../reducers/today-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const signInPatient = (email: string, password: string) => async () => {
  try {
    const res = await API.post<{ next: string }>(PATIENT_API.SIGN_IN, { email, password });
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const signUpPatient = (email: string, password: string) => async () => {
  try {
    const res = await API.post<{ next: string }>(PATIENT_API.SIGN_UP, { email, password });
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

/** Also empties the store, so the next person on this device sees nothing of this one. */
export const signOut = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<null>(PATIENT_API.SIGN_OUT);
    dispatch(patientReducer.clearPatient());
    dispatch(clearNotifications());
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const signInStaff = (email: string, password: string) => async () => {
  try {
    const res = await API.post<{ next: string }>(STAFF_API.SIGN_IN, { email, password });
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const signUpStaff = (input: AdminSignUpInput) => async () => {
  try {
    const res = await API.post<null>(STAFF_API.SIGN_UP, input);
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const signOutStaff = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<null>(STAFF_API.SIGN_OUT);
    dispatch(clearStaffPatient());
    dispatch(clearTeam());
    dispatch(clearNotifications());
    dispatch(clearToday());
    dispatch(clearSystemStatus());
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const reportStaffActivity = () => async () => {
  try {
    const res = await API.post<null>(STAFF_API.SESSION);
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
