import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { OnCallData } from "@/types/on-call-type";

interface OnCallState {
  /** The rota and holidays on screen. */
  onCall: OnCallData | null;
}

const initialState: OnCallState = { onCall: null };

export const onCallSlice = createSlice({
  name: "onCall",
  initialState,
  reducers: {
    setOnCall: (state, action: PayloadAction<OnCallData>) => {
      state.onCall = action.payload;
    },
    clearOnCall: () => initialState,
  },
});

export const { setOnCall, clearOnCall } = onCallSlice.actions;

export default onCallSlice.reducer;
