/** "3 December" from a YYYY-MM-DD day or a timestamp. */
export const formatDay = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

/** "7 h 05 m" from a number of minutes. */
export const formatDuration = (minutes: number) => {
  const whole = Math.round(minutes);
  return `${Math.floor(whole / 60)} h ${String(whole % 60).padStart(2, "0")} m`;
};

export const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
