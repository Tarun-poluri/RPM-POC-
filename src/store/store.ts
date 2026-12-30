import { Action, configureStore, ThunkAction } from "@reduxjs/toolkit";
import notificationReducer from "./reducers/notification-reducer";
import patientReducer from "./reducers/patient-reducer";
import staffPatientReducer from "./reducers/staff-patient-reducer";
import teamReducer from "./reducers/team-reducer";

export const store = configureStore({
  reducer: {
    notification: notificationReducer,
    patient: patientReducer,
    staffPatient: staffPatientReducer,
    team: teamReducer,
  },
});

export type AppDispatch = typeof store.dispatch;
export type RootState = ReturnType<typeof store.getState>;
export type AppStore = ReturnType<typeof configureStore>;
export type AppThunk<ReturnType = void> = ThunkAction<
  ReturnType,
  RootState,
  unknown,
  Action<string>
>;
