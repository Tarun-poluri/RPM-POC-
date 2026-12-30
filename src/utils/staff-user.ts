import "server-only";
import { get } from "@/store/server-api-action/server-apis";
import type { StaffUser } from "@/types/staff-type";
import { PUBLIC_PATH, STAFF_API } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

/** Name and role for the staff layouts, read before the page renders. */
export const getStaffUser = async () =>
  serverData(await get<StaffUser>(STAFF_API.SESSION), PUBLIC_PATH.STAFF_LOGIN);
