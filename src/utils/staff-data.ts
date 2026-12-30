import "server-only";
import { notFound } from "next/navigation";
import { get } from "@/store/server-api-action/server-apis";
import { PUBLIC_PATH } from "@/utils/constant";
import { serverData } from "@/utils/server-data";

/** A staff server page's read. A patient outside the care team is shown as not found. */
export async function staffData<T>(url: string): Promise<T> {
  const res = await get<T>(url);
  if (res.status === 404) {
    notFound();
  }
  return serverData(res, PUBLIC_PATH.STAFF_LOGIN);
}
