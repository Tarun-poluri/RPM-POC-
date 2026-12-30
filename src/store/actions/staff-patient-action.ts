"use client";

import type {
  CreatedPatient,
  ExclusionInput,
  NewPatientInput,
  Onboarding,
  PatientBaseline,
} from "@/types/staff-patient-type";
import { apiFailure } from "@/utils/api-failure";
import { STAFF_PATIENT_API } from "@/utils/constant";
import * as staffPatientReducer from "../reducers/staff-patient-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const addPatient = (input: NewPatientInput) => async () => {
  try {
    const res = await API.post<CreatedPatient>(STAFF_PATIENT_API.LIST, input);
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const loadOnboarding = (id: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.get<Onboarding>(STAFF_PATIENT_API.onboarding(id));
    if (res.data.data) {
      dispatch(staffPatientReducer.setOnboarding(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const setOnboardingItem = (id: string, item: string, done: boolean) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.put<Onboarding>(STAFF_PATIENT_API.onboarding(id), { item, done });
    if (res.data.data) {
      dispatch(staffPatientReducer.setOnboarding(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const finishOnboarding = (id: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<Onboarding>(STAFF_PATIENT_API.finish(id));
    if (res.data.data) {
      dispatch(staffPatientReducer.setOnboarding(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const excludeBaselineDays = (id: string, input: ExclusionInput) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<PatientBaseline>(STAFF_PATIENT_API.baselineExclusions(id), input);
    if (res.data.data) {
      dispatch(staffPatientReducer.setBaseline(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
