"use client";

import type { AuditData } from "@/types/audit-type";
import { apiFailure } from "@/utils/api-failure";
import { AUDIT_API } from "@/utils/constant";
import { setAudit } from "../reducers/audit-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const getAudit = (code: string, page: number) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.get<AuditData>(AUDIT_API.LIST, { code, page });
    if (res.data.data) {
      dispatch(setAudit(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
