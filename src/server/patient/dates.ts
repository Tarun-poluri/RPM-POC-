import "server-only";

const TIME_ZONE = "Asia/Kolkata";
const DAY_MS = 86_400_000;

/** YYYY-MM-DD in India. */
export const dayKey = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });

export const daysAgo = (count: number) => dayKey(new Date(Date.now() - count * DAY_MS));

export const formatDate = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString("en-GB", { ...options, timeZone: TIME_ZONE });

export const greeting = () => {
  const hour = Number(new Date().toLocaleTimeString("en-GB", { timeZone: TIME_ZONE, hour: "2-digit" }));
  if (hour < 12) {
    return "Good morning";
  }
  return hour < 17 ? "Good afternoon" : "Good evening";
};
