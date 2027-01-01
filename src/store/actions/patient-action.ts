"use client";

import type { CheckinInput, DetailsInput, HealthAnswers, PatientProfile, WatchConnection, WatchToday } from "@/types/patient-type";
import { apiFailure } from "@/utils/api-failure";
import { PATIENT_DATA_API } from "@/utils/constant";
import * as patientReducer from "../reducers/patient-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const giveConsent = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<PatientProfile>(PATIENT_DATA_API.CONSENTS);
    if (res.data.data) {
      dispatch(patientReducer.setProfile(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const saveDetails = (input: DetailsInput) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.put<PatientProfile>(PATIENT_DATA_API.DETAILS, input);
    if (res.data.data) {
      dispatch(patientReducer.setProfile(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const saveReminder = (reminderTime: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.put<PatientProfile>(PATIENT_DATA_API.REMINDER, { reminderTime });
    if (res.data.data) {
      dispatch(patientReducer.setProfile(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const saveHealth = (answers: HealthAnswers) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.put<PatientProfile>(PATIENT_DATA_API.HEALTH, answers);
    if (res.data.data) {
      dispatch(patientReducer.setProfile(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const addMedicine = (name: string, schedule: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<PatientProfile>(PATIENT_DATA_API.MEDICINES, { name, schedule });
    if (res.data.data) {
      dispatch(patientReducer.setProfile(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const setWatchLink = (linked: boolean) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.put<PatientProfile>(PATIENT_DATA_API.WATCH, { linked });
    if (res.data.data) {
      dispatch(patientReducer.setProfile(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const getWatchConnection = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<WatchConnection>(PATIENT_DATA_API.WATCH);
    if (res.data.data) {
      dispatch(patientReducer.setWatchConnection(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const getWatchToday = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.get<WatchToday>(PATIENT_DATA_API.WATCH_TODAY);
    if (res.data.data) {
      dispatch(patientReducer.setWatchToday(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const completeSetup = () => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<PatientProfile>(PATIENT_DATA_API.SETUP);
    if (res.data.data) {
      dispatch(patientReducer.setProfile(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const sendCheckin = (input: CheckinInput) => async () => {
  try {
    const res = await API.post<{ urgent: boolean }>(PATIENT_DATA_API.CHECKINS, input);
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
