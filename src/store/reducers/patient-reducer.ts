import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { CheckinSummary, PatientHome, PatientProfile, PatientProgress } from "@/types/patient-type";

interface PatientState {
  profile: PatientProfile | null;
  home: PatientHome | null;
  progress: PatientProgress | null;
  latestCheckin: CheckinSummary | null;
}

const initialState: PatientState = {
  profile: null,
  home: null,
  progress: null,
  latestCheckin: null,
};

export const patientSlice = createSlice({
  name: "patient",
  initialState,
  reducers: {
    setProfile: (state, action: PayloadAction<PatientProfile>) => {
      state.profile = action.payload;
    },
    setHome: (state, action: PayloadAction<PatientHome>) => {
      state.home = action.payload;
    },
    setProgress: (state, action: PayloadAction<PatientProgress>) => {
      state.progress = action.payload;
    },
    setLatestCheckin: (state, action: PayloadAction<CheckinSummary>) => {
      state.latestCheckin = action.payload;
    },
    clearPatient: () => initialState,
  },
});

export const { setProfile, setHome, setProgress, setLatestCheckin, clearPatient } = patientSlice.actions;

export default patientSlice.reducer;
