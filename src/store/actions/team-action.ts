"use client";

import type { NewMemberInput, TeamData } from "@/types/team-type";
import { apiFailure } from "@/utils/api-failure";
import { TEAM_API } from "@/utils/constant";
import { setTeam } from "../reducers/team-reducer";
import * as API from "../server-api-action/client-apis";
import type { AppDispatch } from "../store";

export const addMember = (input: NewMemberInput) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.post<TeamData>(TEAM_API.LIST, input);
    if (res.data.data) {
      dispatch(setTeam(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const saveClinicEmail = (id: string, email: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.put<TeamData>(TEAM_API.careTeam(id), { email });
    if (res.data.data) {
      dispatch(setTeam(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};

export const deactivateMember = (id: string) => async (dispatch: AppDispatch) => {
  try {
    const res = await API.patch<TeamData>(TEAM_API.member(id));
    if (res.data.data) {
      dispatch(setTeam(res.data.data));
    }
    return res.data;
  } catch (error) {
    return apiFailure(error);
  }
};
