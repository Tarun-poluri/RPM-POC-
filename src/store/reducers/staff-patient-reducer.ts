import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Onboarding, PatientBaseline, PatientLimits } from "@/types/staff-patient-type";

interface StaffPatientState {
  /** The checklist on screen. */
  onboarding: Onboarding | null;
  /** The baseline on screen. */
  baseline: PatientBaseline | null;
  /** The limits on screen. */
  limits: PatientLimits | null;
}

const initialState: StaffPatientState = { onboarding: null, baseline: null, limits: null };

export const staffPatientSlice = createSlice({
  name: "staffPatient",
  initialState,
  reducers: {
    setOnboarding: (state, action: PayloadAction<Onboarding>) => {
      state.onboarding = action.payload;
    },
    setBaseline: (state, action: PayloadAction<PatientBaseline>) => {
      state.baseline = action.payload;
    },
    setLimits: (state, action: PayloadAction<PatientLimits>) => {
      state.limits = action.payload;
    },
    clearStaffPatient: () => initialState,
  },
});

export const { setOnboarding, setBaseline, setLimits, clearStaffPatient } = staffPatientSlice.actions;

export default staffPatientSlice.reducer;
