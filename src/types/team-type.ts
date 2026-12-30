/** What both account forms send about the person. */
export type NewAccountInput = {
  name: string;
  email: string;
  /** E.164, e.g. "+919000000001". */
  mobile: string;
  password: string;
};

/** What the Team screen's form sends. */
export type NewMemberInput = NewAccountInput & { role: string; careTeamId: string };

/** What the admin sign-up page sends. */
export type AdminSignUpInput = NewAccountInput & { role: string; setupCode: string };

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: string;
  roleLabel: string;
  careTeam: string;
  status: "invited" | "active" | "deactivated";
};

export type CareTeam = { id: string; name: string; nurses: number; doctors: number };

export type TeamData = { members: TeamMember[]; careTeams: CareTeam[]; fetchedAt: number };
