import { createSlice } from "@reduxjs/toolkit";

/** Sample Garmin link status. Kept in memory until the real link is wired, so a reload resets it. */
export const watchSlice = createSlice({
  name: "watch",
  initialState: { linked: false },
  reducers: {
    connectWatch: (state) => {
      state.linked = true;
    },
    disconnectWatch: (state) => {
      state.linked = false;
    },
  },
});

export const { connectWatch, disconnectWatch } = watchSlice.actions;

export default watchSlice.reducer;
