import { Action, configureStore, ThunkAction } from "@reduxjs/toolkit";
import auditReducer from "./reducers/audit-reducer";
import notificationReducer from "./reducers/notification-reducer";
import onCallReducer from "./reducers/on-call-reducer";
import patientReducer from "./reducers/patient-reducer";
import staffAlertReducer from "./reducers/staff-alert-reducer";
import staffPatientReducer from "./reducers/staff-patient-reducer";
import systemReducer from "./reducers/system-reducer";
import teamReducer from "./reducers/team-reducer";
import todayReducer from "./reducers/today-reducer";

export const store = configureStore({
  reducer: {
    audit: auditReducer,
    notification: notificationReducer,
    onCall: onCallReducer,
    patient: patientReducer,
    staffAlert: staffAlertReducer,
    staffPatient: staffPatientReducer,
    system: systemReducer,
    team: teamReducer,
    today: todayReducer,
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
