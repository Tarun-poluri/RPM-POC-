import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { TodayData } from "@/types/today-type";

interface TodayState {
  /** The Today screen's latest read. */
  today: TodayData | null;
}

const initialState: TodayState = { today: null };

export const todaySlice = createSlice({
  name: "today",
  initialState,
  reducers: {
    setToday: (state, action: PayloadAction<TodayData>) => {
      state.today = action.payload;
    },
    clearToday: () => initialState,
  },
});

export const { setToday, clearToday } = todaySlice.actions;

export default todaySlice.reducer;
