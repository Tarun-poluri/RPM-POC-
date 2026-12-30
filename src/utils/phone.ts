import { parsePhoneNumberFromString } from "libphonenumber-js";

/** Country the clinic is in. */
export const DEFAULT_COUNTRY = "IN";

/** A stored number in E.164 form. Numbers saved without a country code are Indian. */
export const toE164 = (phone: string) => (!phone || phone.startsWith("+") ? phone : `+91${phone}`);

/** e.g. "+91 90000 00002". Accepts a number with or without the leading "+". */
export const formatPhone = (phone: string) => {
  const full = phone.startsWith("+") ? phone : `+${phone}`;
  return parsePhoneNumberFromString(full)?.formatInternational() ?? full;
};
