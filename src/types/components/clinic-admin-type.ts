import type { AuditEntry, Shift, Member, CARE_TEAMS } from "@/utils/mock-data/admin";
import type { KeyValue } from "@/types/ui-type";

export interface AccessProps {
  entries: AuditEntry[];
}

export interface OnCallProps {
  shifts: Shift[];
  doctors: string[];
  holidays: KeyValue[];
}

export interface TeamProps {
  members: Member[];
  teams: typeof CARE_TEAMS;
}
