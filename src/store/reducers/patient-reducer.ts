import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { CheckinSummary, PatientHome, PatientProfile, PatientProgress, WatchConnection, WatchToday } from "@/types/patient-type";

interface PatientState {
  profile: PatientProfile | null;
  home: PatientHome | null;
  progress: PatientProgress | null;
  latestCheckin: CheckinSummary | null;
  watchConnection: WatchConnection | null;
  watchToday: WatchToday | null;
}

const initialState: PatientState = {
  profile: null,
  home: null,
  progress: null,
  latestCheckin: null,
  watchConnection: null,
  watchToday: null,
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
    setWatchConnection: (state, action: PayloadAction<WatchConnection>) => {
      state.watchConnection = action.payload;
    },
    setWatchToday: (state, action: PayloadAction<WatchToday>) => {
      state.watchToday = action.payload;
    },
    clearPatient: () => initialState,
  },
});

export const { setProfile, setHome, setProgress, setLatestCheckin, setWatchConnection, setWatchToday, clearPatient } = patientSlice.actions;

export default patientSlice.reducer;
