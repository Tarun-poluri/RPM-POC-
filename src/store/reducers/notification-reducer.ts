import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { NotificationData } from "@/types/notification-type";

interface NotificationState {
  /** The signed-in staff member's unread notices. */
  notifications: NotificationData | null;
}

const initialState: NotificationState = { notifications: null };

export const notificationSlice = createSlice({
  name: "notification",
  initialState,
  reducers: {
    setNotifications: (state, action: PayloadAction<NotificationData>) => {
      state.notifications = action.payload;
    },
    clearNotifications: () => initialState,
  },
});

export const { setNotifications, clearNotifications } = notificationSlice.actions;

export default notificationSlice.reducer;
