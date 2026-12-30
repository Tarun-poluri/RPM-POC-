/** One unread in-app alert notice. It names the patient by code only. */
export type StaffNotice = {
  id: string;
  level: "urgent" | "review";
  text: string;
  at: string;
  /** Null when the reader can no longer see the patient. */
  alertId: string | null;
};

export type NotificationData = {
  /** The newest unread notices. */
  items: StaffNotice[];
  unread: number;
  fetchedAt: number;
};
