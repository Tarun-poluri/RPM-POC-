"use client";

import type { PatientAuthMode } from "@/types/api-type";
import type { StaffEnrolment } from "@/types/staff-type";
import type { AdminSignUpInput } from "@/types/team-type";
import { apiFailure } from "@/utils/api-failure";
import { PATIENT_API, STAFF_API } from "@/utils/constant";
import { clearNotifications } from "../reducers/notification-reducer";
import * as patientReducer from "../reducers/patient-reducer";
import { clearStaffPatient } from "../reducers/staff-patient-reducer";
import { clearTeam } from "../reducers/team-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const sendCode = (mobile: string, mode: PatientAuthMode) => async () => {
  try {
    const res = await API.post<null>(PATIENT_API.SEND_CODE, { mobile, mode });
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const verifyCode = (mobile: string, code: string) => async () => {
  try {
    const res = await API.post<{ next: string }>(PATIENT_API.VERIFY_CODE, { mobile, code });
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
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const startStaffEnrolment = () => async () => {
  try {
    const res = await API.post<StaffEnrolment>(STAFF_API.FACTOR);
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const verifyStaffCode = (code: string) => async () => {
  try {
    const res = await API.post<{ next: string }>(STAFF_API.CODE, { code });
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
