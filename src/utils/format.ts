/** "3 December" from a YYYY-MM-DD day or a timestamp. */
export const formatDay = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
