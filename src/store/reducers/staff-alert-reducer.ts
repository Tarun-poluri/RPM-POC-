import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AlertDetail } from "@/types/staff-alert-type";

interface StaffAlertState {
  /** The alert on screen. */
  alert: AlertDetail | null;
}

const initialState: StaffAlertState = { alert: null };

export const staffAlertSlice = createSlice({
  name: "staffAlert",
  initialState,
  reducers: {
    setAlert: (state, action: PayloadAction<AlertDetail>) => {
      state.alert = action.payload;
    },
  },
});

export const { setAlert } = staffAlertSlice.actions;

export default staffAlertSlice.reducer;
