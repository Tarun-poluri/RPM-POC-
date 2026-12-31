/** One notice for the signed-in user. Its text names a patient by code only. */
export type Notice = {
  id: string;
  tone: "urgent" | "review" | "info";
  text: string;
  at: string;
  /** The screen it is about. Null when there is none, or the reader can no longer open it. */
  href: string | null;
  isRead: boolean;
};

export type NotificationData = {
  /** Newest first. */
  items: Notice[];
  unread: number;
  fetchedAt: number;
};
