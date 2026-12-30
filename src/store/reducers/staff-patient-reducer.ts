import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Onboarding } from "@/types/staff-patient-type";

interface StaffPatientState {
  /** The checklist on screen. */
  onboarding: Onboarding | null;
}

const initialState: StaffPatientState = { onboarding: null };

export const staffPatientSlice = createSlice({
  name: "staffPatient",
  initialState,
  reducers: {
    setOnboarding: (state, action: PayloadAction<Onboarding>) => {
      state.onboarding = action.payload;
    },
    clearStaffPatient: () => initialState,
  },
});

export const { setOnboarding, clearStaffPatient } = staffPatientSlice.actions;

export default staffPatientSlice.reducer;
