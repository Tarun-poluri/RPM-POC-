import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AuditData } from "@/types/audit-type";

interface AuditState {
  /** The entries on screen. */
  audit: AuditData | null;
}

const initialState: AuditState = { audit: null };

export const auditSlice = createSlice({
  name: "audit",
  initialState,
  reducers: {
    setAudit: (state, action: PayloadAction<AuditData>) => {
      state.audit = action.payload;
    },
    clearAudit: () => initialState,
  },
});

export const { setAudit, clearAudit } = auditSlice.actions;

export default auditSlice.reducer;
