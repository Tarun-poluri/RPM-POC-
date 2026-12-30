import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { SystemStatus } from "@/types/system-type";

interface SystemState {
  /** The status screen's latest read. */
  status: SystemStatus | null;
}

const initialState: SystemState = { status: null };

export const systemSlice = createSlice({
  name: "system",
  initialState,
  reducers: {
    setSystemStatus: (state, action: PayloadAction<SystemStatus>) => {
      state.status = action.payload;
    },
    clearSystemStatus: () => initialState,
  },
});

export const { setSystemStatus, clearSystemStatus } = systemSlice.actions;

export default systemSlice.reducer;
