import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { TeamData } from "@/types/team-type";

interface TeamState {
  /** The staff list on screen. */
  team: TeamData | null;
}

const initialState: TeamState = { team: null };

export const teamSlice = createSlice({
  name: "team",
  initialState,
  reducers: {
    setTeam: (state, action: PayloadAction<TeamData>) => {
      state.team = action.payload;
    },
    clearTeam: () => initialState,
  },
});

export const { setTeam, clearTeam } = teamSlice.actions;

export default teamSlice.reducer;
